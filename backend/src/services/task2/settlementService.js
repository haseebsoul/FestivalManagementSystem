import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Registration from "../../models/Registration.js";
import {
  touchEventWrites,
  touchParticipantWrites,
  touchFestivalScheduleWrites
} from "./transactionService.js";
import { findParticipantScheduleConflict } from "../task3/participantScheduleService.js";
import { getEntryMemberAllowances } from "./allowanceService.js";
import { createTask2Notice } from "./notificationService.js";
import { ensureInvoiceForConfirmedEntry } from "../task3/billingService.js";
import { hasVenueSeatsForOneMore } from "../task3/venueCapacityService.js";
import { appendAuditLog } from "../task3/auditService.js";

function compareText(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

async function getEventOccupancy(eventId, session) {
  const legacyCount = await Registration.countDocuments({ eventId }).session(session);
  const confirmedCount = await Entry.countDocuments({ eventId, status: "confirmed" }).session(session);
  return {
    legacyCount,
    confirmedCount,
    occupied: legacyCount + confirmedCount
  };
}

/**
 * Settles every open event with a vacancy. Event precedence is fee descending,
 * then code ascending by direct text comparison. Within an event, stored
 * division rank, submittedAt and the allocated sequence form the queue order.
 *
 * Must be called inside the caller's MongoDB transaction.
 */
export async function settleWaitingClaims(session, festivalClockAt) {
  if (!session) throw new TypeError("A MongoDB session is required for settlement.");

  await touchFestivalScheduleWrites(session);

  const clock = new Date(festivalClockAt);
  const events = await Event.find({
    publicationStatus: "Published",
    cancelledAt: null,
    openingAt: { $lte: clock },
    closingAt: { $gt: clock }
  }).session(session);

  const feePaisaOf = event => Number.isInteger(event.feePaisa) ? event.feePaisa : Number(event.fee || 0) * 100;
  events.sort((a, b) => feePaisaOf(b) - feePaisaOf(a) || compareText(a.code, b.code));

  let promotedEntries = 0;
  const promotedIds = [];

  for (const event of events) {
    await touchEventWrites(event._id, session);

    while (true) {
      const occupancy = await getEventOccupancy(event._id, session);
      if (occupancy.occupied >= event.capacity) break;
      if (!await hasVenueSeatsForOneMore(event, session)) break;

      const waiting = await Entry.find({
        eventId: event._id,
        status: "waiting",
        active: true
      }).sort({
        divisionRankSnapshot: 1,
        submittedAt: 1,
        sequence: 1
      }).session(session);

      let promoted = false;
      for (const claim of waiting) {
        await touchParticipantWrites(claim.memberIds, session);

        const scheduleConflict = await findParticipantScheduleConflict(
          event._id,
          claim.memberIds,
          session
        );

        if (scheduleConflict) {
          // Preserve queue position; try the next eligible claim.
          continue;
        }

        const allowances = await getEntryMemberAllowances(claim.memberIds, session);
        if (allowances.some((item) => item.blocked)) {
          // Keep this claim in place. A later eligible claim may use the vacancy.
          continue;
        }

        claim.status = "confirmed";
        claim.active = true;
        claim.confirmedAt = clock;
        claim.lastChangeId = "promotion:" + String(claim._id);
        await claim.save({ session });
        await appendAuditLog({
          actorType: "system", actorId: null, action: "entry.promoted",
          resourceType: "Entry", resourceId: claim._id,
          before: { status: "waiting" }, after: { status: "confirmed" },
          metadata: { eventId: String(event._id), eventCode: event.code, entryId: String(claim._id) },
          session
        });
        await ensureInvoiceForConfirmedEntry(claim._id, session);

        for (const memberId of claim.memberIds) {
          await createTask2Notice({
            recipientId: memberId,
            eventId: event._id,
            eventCode: event.code,
            entryId: claim._id,
            teamId: claim.teamId,
            changeId: claim.lastChangeId,
            action: "promoted",
            title: "Waiting-list place confirmed",
            message: "Your waiting-list entry for " + event.code + " has been promoted to Confirmed.",
            session
          });
        }

        promotedEntries += 1;
        promotedIds.push(claim._id);
        promoted = true;
        break;
      }

      if (!promoted) break;
    }
  }

  return { promotedEntries, promotedIds };
}

export { getEventOccupancy };
