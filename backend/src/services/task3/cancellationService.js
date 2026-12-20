import mongoose from "mongoose";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Session from "../../models/Session.js";
import Venue from "../../models/Venue.js";
import Invitation from "../../models/Invitation.js";
import Payment from "../../models/Payment.js";
import Invoice from "../../models/Invoice.js";
import RefundInstallment from "../../models/RefundInstallment.js";
import JudgeAssignment from "../../models/JudgeAssignment.js";
import Attendance from "../../models/Attendance.js";
import {
  withTransaction,
  touchFestivalScheduleWrites,
  touchEventWrites,
  touchParticipantWrites,
  touchJudgeAssignmentWrites
} from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { settleWaitingClaims } from "../task2/settlementService.js";
import { unlockTeamForEntry } from "../task2/rosterLockService.js";
import { createTask2Notice } from "../task2/notificationService.js";
import { ensureInvoiceForConfirmedEntry } from "./billingService.js";
import { runIdempotent } from "./idempotencyService.js";
import { appendAuditLog } from "./auditService.js";

function httpError(message, statusCode = 400, code = "INVALID_INPUT", details = null) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}

function requireId(value) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid event identifier.", 400, "INVALID_INPUT");
}

async function cancelInvoiceAndPayments(entry, clock, reason, session) {
  let invoice = await Invoice.findOne({ entryId: entry._id }).session(session);
  if (!invoice && entry.status === "confirmed") {
    await ensureInvoiceForConfirmedEntry(entry._id, session);
    invoice = await Invoice.findOne({ entryId: entry._id }).session(session);
  }
  if (!invoice) return null;

  const verifiedRows = await Payment.aggregate([
    { $match: { invoiceId: invoice._id, status: "verified" } },
    { $group: { _id: null, total: { $sum: "$amountPaisa" } } }
  ]).session(session);
  const pendingRows = await Payment.aggregate([
    { $match: { invoiceId: invoice._id, status: "pending" } },
    { $group: { _id: null, total: { $sum: "$amountPaisa" } } }
  ]).session(session);
  const refundRows = await RefundInstallment.aggregate([
    { $match: { invoiceId: invoice._id } },
    { $group: { _id: null, total: { $sum: "$amountPaisa" } } }
  ]).session(session);

  const verified = verifiedRows[0]?.total || 0;
  const pendingAmount = pendingRows[0]?.total || 0;
  const refunded = refundRows[0]?.total || 0;
  if (![verified, pendingAmount, refunded].every(Number.isSafeInteger)) {
    throw httpError("Stored payment totals are not valid whole-paisa amounts.", 409, "INVALID_PAISE_TOTAL");
  }

  const updatedInvoice = await Invoice.findOneAndUpdate(
    { _id: invoice._id, version: invoice.version },
    {
      $set: {
        status: "void",
        settledAt: null,
        refundEntitlementPaisa: verified,
        refundedPaisa: refunded,
        withdrawalType: "cancellation",
        withdrawnAt: clock,
        voidReason: reason
      },
      $inc: { version: 1 }
    },
    { returnDocument: "after", session, runValidators: true }
  );
  if (!updatedInvoice) throw httpError("Invoice changed during event cancellation.", 409, "STALE_VERSION");

  const pendingPayments = await Payment.find({ invoiceId: invoice._id, status: "pending" }).session(session);
  for (const payment of pendingPayments) {
    const updatedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, status: "pending", version: payment.version },
      { $set: { status: "void", voidedAt: clock }, $inc: { version: 1 } },
      { returnDocument: "after", session, runValidators: true }
    );
    if (!updatedPayment) throw httpError("Payment changed during event cancellation.", 409, "STALE_VERSION");
  }

  return {
    entryId: String(entry._id),
    preCancellationVerifiedPaisa: verified,
    preCancellationPendingPaisa: pendingAmount,
    refundEntitlementPaisa: verified,
    alreadyRefundedPaisa: refunded,
    remainingRefundPaisa: Math.max(0, verified - refunded)
  };
}

export async function cancelPublishedEvent({ eventId, adminId, reason, idempotencyKey }) {
  requireId(eventId);
  if (!mongoose.isValidObjectId(adminId)) throw httpError("Invalid administrator identifier.", 400, "INVALID_INPUT");
  const why = String(reason || "").trim();
  if (!why || why.length > 1000) throw httpError("A cancellation reason between 1 and 1,000 characters is required.", 422);

  return withTransaction(async (session) => runIdempotent({
    session,
    operationType: "event.cancel",
    scope: "event:" + String(eventId),
    actorId: adminId,
    clientKey: idempotencyKey,
    request: { eventId: String(eventId), reason: why },
    execute: async () => {
      await touchFestivalScheduleWrites(session);
      await touchEventWrites(eventId, session);
      const event = await Event.findOne({ _id: eventId, publicationStatus: "Published" }).session(session);
      if (!event) throw httpError("Published event not found.", 404, "NOT_FOUND");
      if (event.cancelledAt) {
        // Repeat cancellation is idempotent: return the existing public
        // cancellation record without repeating any side effects.
        return {
          event: {
            id: String(event._id), code: event.code, title: event.title,
            cancelledAt: event.cancelledAt, cancellationReason: event.cancellationReason
          },
          alreadyCancelled: true,
          entriesWithdrawn: 0,
          pendingInvitationsRevoked: 0,
          releasedVenueId: null,
          releasedJudges: 0,
          refundSummary: [],
          settlement: null
        };
      }

      const clock = await getFestivalNow(session);
      // Cancellation remains available after registration closes; it is
      // blocked only once attendance has opened.
      const attendanceExists = await Attendance.exists({ eventId }).session(session);
      if (event.attendanceOpenedAt || attendanceExists) {
        throw httpError("An event cannot be cancelled after attendance opens.", 409, "ATTENDANCE_ALREADY_OPEN");
      }

      const activeAssignments = await JudgeAssignment.find({ eventId, status: "active" }).session(session);
      await touchJudgeAssignmentWrites(activeAssignments.map(item => item.judgeId), session);
      const entries = await Entry.find({ eventId }).sort({ submittedAt: 1, sequence: 1 }).session(session);
      const refundSummary = [];
      let entriesWithdrawn = 0;

      for (const entry of entries) {
        // Previously withdrawn entries are included: cancellation replaces
        // their prior entitlement with 100% of verified payments, minus any
        // refund installments already paid (handled in cancelInvoiceAndPayments).
        const refund = await cancelInvoiceAndPayments(entry, clock, why, session);
        if (refund) refundSummary.push(refund);

        if (entry.status === "confirmed" || entry.status === "waiting") {
          await touchParticipantWrites(entry.memberIds, session);
          const withdrawn = await Entry.findOneAndUpdate(
            { _id: entry._id, status: entry.status, active: true },
            {
              $set: {
                status: "withdrawn", active: false, withdrawnAt: clock,
                withdrawnBy: adminId, withdrawalReason: why
              }
            },
            { returnDocument: "after", session, runValidators: true }
          );
          if (!withdrawn) throw httpError("An entry changed during event cancellation.", 409, "STALE_VERSION");
          await unlockTeamForEntry(entry.teamId, entry._id, clock, session);
          entriesWithdrawn += 1;
        }

        const changeId = "event-cancelled:" + String(event._id);
        for (const memberId of entry.memberIds) {
          await createTask2Notice({
            recipientId: memberId, eventId: event._id, eventCode: event.code,
            entryId: entry._id, teamId: entry.teamId, changeId,
            action: "withdrawn", reason: why, title: "Festival event cancelled",
            message: "Event " + event.code + " was cancelled. Reason: " + why,
            session
          });
        }
      }

      const invitations = await Invitation.find({ eventId, status: "pending" }).session(session);
      for (const invitation of invitations) {
        const revoked = await Invitation.findOneAndUpdate(
          { _id: invitation._id, status: "pending" },
          { $set: { status: "revoked", revokedAt: clock, outcomeActorId: adminId } },
          { returnDocument: "after", session, runValidators: true }
        );
        if (!revoked) throw httpError("An invitation changed during event cancellation.", 409, "STALE_VERSION");
        const changeId = "event-cancelled-invitation:" + String(invitation._id);
        for (const recipientId of [invitation.recipientId, invitation.senderId]) {
          await createTask2Notice({
            recipientId, eventId, eventCode: event.code, teamId: invitation.teamId,
            changeId, action: "invitation-revoked", title: "Competition invitation cancelled",
            message: "An invitation for " + event.code + " ended because the event was cancelled.",
            session
          });
        }
      }

      const scheduled = await Session.findOne({ eventId }).session(session);
      let releasedVenueId = null;
      if (scheduled) {
        const venue = await Venue.findById(scheduled.venueId).session(session);
        if (!venue) throw httpError("The allocated venue could not be found.", 409, "VENUE_NOT_FOUND");
        const releasedVenue = await Venue.findOneAndUpdate(
          { _id: venue._id, version: venue.version },
          { $inc: { version: 1 } },
          { returnDocument: "after", session, runValidators: true }
        );
        if (!releasedVenue) throw httpError("The venue allocation changed during cancellation.", 409, "STALE_VERSION");
        const deletedSession = await Session.findOneAndDelete({ _id: scheduled._id, version: scheduled.version }).session(session);
        if (!deletedSession) throw httpError("The session allocation changed during cancellation.", 409, "STALE_VERSION");
        releasedVenueId = String(venue._id);
      }

      let releasedJudges = 0;
      for (const assignment of activeAssignments) {
        const released = await JudgeAssignment.findOneAndUpdate(
          { _id: assignment._id, status: "active", version: assignment.version },
          {
            $set: { status: "released", releasedAt: clock, releaseReason: ("Event cancelled: " + why).slice(0, 500) },
            $inc: { version: 1 }
          },
          { returnDocument: "after", session, runValidators: true }
        );
        if (!released) throw httpError("A judge assignment changed during event cancellation.", 409, "STALE_VERSION");
        releasedJudges += 1;
      }

      const cancelledEvent = await Event.findOneAndUpdate(
        {
          _id: event._id, publicationStatus: "Published", cancelledAt: null,
          task2Revision: event.task2Revision
        },
        { $set: { cancelledAt: clock, cancelledBy: adminId, cancellationReason: why } },
        { returnDocument: "after", session, runValidators: true }
      );
      if (!cancelledEvent) throw httpError("The event changed during cancellation.", 409, "STALE_VERSION");

      await appendAuditLog({
        actorType: "user", actorId: adminId, action: "event.cancelled",
        resourceType: "Event", resourceId: cancelledEvent._id,
        before: { cancelledAt: null, releasedVenueId },
        after: { code: cancelledEvent.code, cancelledAt: clock, reason: why, entriesWithdrawn, releasedJudges, releasedVenueId, refundSummary },
        metadata: { eventId: String(eventId) }, session
      });
      const settlement = await settleWaitingClaims(session, clock);
      return {
        event: {
          id: String(cancelledEvent._id), code: cancelledEvent.code,
          title: cancelledEvent.title, cancelledAt: clock, cancellationReason: why
        },
        entriesWithdrawn,
        pendingInvitationsRevoked: invitations.length,
        releasedVenueId,
        releasedJudges,
        refundSummary,
        settlement
      };
    }
  }));
}