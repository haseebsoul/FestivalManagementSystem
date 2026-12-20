import mongoose from "mongoose";
import Event from "../../models/Event.js";
import Entry from "../../models/Entry.js";
import Session from "../../models/Session.js";
import Invoice from "../../models/Invoice.js";
import Attendance from "../../models/Attendance.js";
import { withTransaction } from "../task2/transactionService.js";
import { getFestivalNow } from "../task2/clockProcessor.js";
import { runIdempotent } from "./idempotencyService.js";
import { appendAuditLog } from "./auditService.js";

function httpError(message, statusCode = 400, code = "INVALID_INPUT", details = null) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  if (details) error.details = details;
  return error;
}
function requireId(value, label) {
  if (!mongoose.isValidObjectId(value)) throw httpError("Invalid " + label + ".", 400, "INVALID_INPUT");
}
function assertOwner(event, actor) {
  if (actor.role === "admin") return;
  if (actor.role !== "organizer" || String(event.organizerId) !== String(actor._id)) {
    throw httpError("You do not own this event.", 403, "FORBIDDEN");
  }
}
function serialize(doc) { return doc.toObject ? doc.toObject() : doc; }

export async function openEventAttendance({ eventId, actor, idempotencyKey }) {
  requireId(eventId, "event identifier");
  return withTransaction(async session => runIdempotent({
    session,
    operationType: "attendance.open",
    scope: "event:" + String(eventId),
    actorId: actor._id,
    clientKey: idempotencyKey,
    request: { eventId: String(eventId) },
    execute: async () => {
      const event = await Event.findById(eventId).session(session);
      if (!event || event.publicationStatus !== "Published" || event.cancelledAt) throw httpError("Published event not found.", 404, "NOT_FOUND");
      assertOwner(event, actor);
      const clock = await getFestivalNow(session);
      if (clock < event.closingAt) throw httpError("Attendance opens only after registration closes.", 409, "ATTENDANCE_NOT_OPEN");
      const scheduled = await Session.findOne({ eventId }).populate({ path: "venueId", select: "name location capacity" }).session(session);
      if (!scheduled || !scheduled.venueId) throw httpError("A scheduled venue and session are required before attendance can open.", 409, "SESSION_NOT_FOUND");
      const firstOpen = !event.attendanceOpenedAt;
      if (firstOpen) {
        event.attendanceOpenedAt = clock;
        event.attendanceOpenedBy = actor._id;
        await event.save({ session });
      }
      const entries = await Entry.find({ eventId, status: "confirmed", active: true }).sort({ confirmedAt: 1, sequence: 1 }).session(session);
      let created = 0;
      const records = [];
      for (const entry of entries) {
        let attendance = await Attendance.findOne({ entryId: entry._id }).session(session);
        if (!attendance) {
          const rosterSnapshot = entry.originalRoster.map(member => ({
            participantId: member.participantId,
            name: member.name,
            email: member.email,
            division: member.division,
            captain: String(member.participantId) === String(entry.originalCaptainId)
          }));
          const attendanceMarks = rosterSnapshot.map(member => ({ participantId: member.participantId, status: "unmarked" }));
          const [createdRecord] = await Attendance.create([{
            eventId: event._id,
            entryId: entry._id,
            sessionId: scheduled._id,
            venueId: scheduled.venueId._id,
            format: event.format,
            sessionSnapshot: {
              startsAt: scheduled.startsAt,
              endsAt: scheduled.endsAt,
              venueName: scheduled.venueId.name,
              venueLocation: scheduled.venueId.location
            },
            rosterSnapshot,
            attendanceMarks,
            lockedAt: clock,
            version: 0
          }], { session });
          attendance = createdRecord;
          created += 1;
        }
        records.push(serialize(attendance));
      }
      if (firstOpen || created > 0) await appendAuditLog({
        actorType: "user", actorId: actor._id, action: "attendance.opened",
        resourceType: "Event", resourceId: event._id,
        before: { attendanceOpenedAt: firstOpen ? null : event.attendanceOpenedAt },
        after: { attendanceOpenedAt: event.attendanceOpenedAt, recordsCreated: created, recordCount: records.length },
        metadata: { eventId: String(event._id), eventCode: event.code }, session
      });
      return { eventId: String(event._id), lockedAt: clock, created, records };
    }
  }));
}

export async function markEntryAttendance({ entryId, actor, participantId, status, expectedVersion, idempotencyKey }) {
  requireId(entryId, "entry identifier");
  requireId(participantId, "participant identifier");
  if (!["present", "absent"].includes(status)) throw httpError("Attendance status must be present or absent.", 422);
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw httpError("A valid attendance version is required.", 422);
  return withTransaction(async session => runIdempotent({
    session,
    operationType: "attendance.mark",
    scope: "entry:" + String(entryId),
    actorId: actor._id,
    clientKey: idempotencyKey,
    request: { entryId: String(entryId), participantId: String(participantId), status, expectedVersion },
    execute: async () => {
      const attendance = await Attendance.findOne({ entryId }).session(session);
      if (!attendance) throw httpError("Attendance has not been opened for this entry.", 404, "NOT_FOUND");
      const event = await Event.findById(attendance.eventId).session(session).lean();
      if (!event) throw httpError("Event not found.", 404, "NOT_FOUND");
      assertOwner(event, actor);
      if (attendance.status !== "open") throw httpError("Finalized attendance is immutable.", 409, "ATTENDANCE_FINALIZED");
      if (attendance.version !== expectedVersion) throw httpError("Attendance changed. Reload before marking again.", 409, "STALE_VERSION");
      if (!attendance.rosterSnapshot.some(member => String(member.participantId) === String(participantId))) {
        throw httpError("Participant is not part of the locked submitted roster.", 404, "NOT_FOUND");
      }
      if (status === "present") {
        const invoice = await Invoice.findOne({ entryId }).session(session).lean();
        if (!invoice || invoice.status !== "settled") {
          throw httpError("An unsettled entry cannot be marked present.", 409, "UNSETTLED_ENTRY_CANNOT_BE_PRESENT");
        }
      }
      const updated = await Attendance.findOneAndUpdate(
        { _id: attendance._id, status: "open", version: expectedVersion },
        { $set: { "attendanceMarks.$[member].status": status }, $inc: { version: 1 } },
        { returnDocument: "after", session, arrayFilters: [{ "member.participantId": participantId }] }
      );
      if (!updated) throw httpError("Attendance changed. Reload before marking again.", 409, "STALE_VERSION");
      const beforeMark = attendance.attendanceMarks.find(mark => String(mark.participantId) === String(participantId));
      await appendAuditLog({
        actorType: "user", actorId: actor._id, action: "attendance.marked",
        resourceType: "Attendance", resourceId: updated._id,
        before: { participantId: String(participantId), status: beforeMark?.status || "unmarked" },
        after: { participantId: String(participantId), status },
        metadata: { eventId: String(attendance.eventId), entryId: String(entryId) }, session
      });
      return { attendance: updated.toObject() };
    }
  }));
}

export async function finalizeEntryAttendance({ entryId, actor, expectedVersion, idempotencyKey }) {
  requireId(entryId, "entry identifier");
  if (!Number.isInteger(expectedVersion) || expectedVersion < 0) throw httpError("A valid attendance version is required.", 422);
  return withTransaction(async session => runIdempotent({
    session,
    operationType: "attendance.finalize",
    scope: "entry:" + String(entryId),
    actorId: actor._id,
    clientKey: idempotencyKey,
    request: { entryId: String(entryId), expectedVersion },
    execute: async () => {
      const attendance = await Attendance.findOne({ entryId }).session(session);
      if (!attendance) throw httpError("Attendance has not been opened for this entry.", 404, "NOT_FOUND");
      const event = await Event.findById(attendance.eventId).session(session).lean();
      if (!event) throw httpError("Event not found.", 404, "NOT_FOUND");
      assertOwner(event, actor);
      if (attendance.status !== "open") throw httpError("Finalized attendance is immutable.", 409, "ATTENDANCE_FINALIZED");
      if (attendance.version !== expectedVersion) throw httpError("Attendance changed. Reload before finalizing.", 409, "STALE_VERSION");
      if (attendance.attendanceMarks.some(mark => mark.status === "unmarked")) {
        throw httpError("Every submitted roster member must be marked present or absent before finalization.", 409, "ATTENDANCE_INCOMPLETE");
      }
      const presentIds = new Set(attendance.attendanceMarks.filter(mark => mark.status === "present").map(mark => String(mark.participantId)));
      for (const id of presentIds) {
        const invoice = await Invoice.findOne({ entryId, memberId: id }).session(session).lean();
        const entryInvoice = invoice || await Invoice.findOne({ entryId }).session(session).lean();
        if (!entryInvoice || entryInvoice.status !== "settled") {
          throw httpError("An unsettled entry cannot contain a present participant.", 409, "UNSETTLED_ENTRY_CANNOT_BE_PRESENT");
        }
      }
      const presentCount = presentIds.size;
      let qualified = null;
      let qualificationReason = null;
      let requiredPresentCount = 0;
      if (attendance.format === "Competition") {
        requiredPresentCount = Math.ceil(attendance.rosterSnapshot.length * 0.75);
        const captain = attendance.rosterSnapshot.find(member => member.captain);
        const captainPresent = Boolean(captain && presentIds.has(String(captain.participantId)));
        qualified = captainPresent && presentCount >= requiredPresentCount;
        if (!captainPresent) qualificationReason = "The recorded team captain was absent.";
        else if (presentCount < requiredPresentCount) qualificationReason = "Fewer than 75 percent of the submitted roster were present.";
      }
      const clock = await getFestivalNow(session);
      const updated = await Attendance.findOneAndUpdate(
        { _id: attendance._id, status: "open", version: expectedVersion },
        { $set: { status: "finalized", finalizedAt: clock, finalizedBy: actor._id, presentCount, requiredPresentCount, qualified, qualificationReason }, $inc: { version: 1 } },
        { returnDocument: "after", session }
      );
      if (!updated) throw httpError("Attendance changed. Reload before finalizing.", 409, "STALE_VERSION");
      await appendAuditLog({
        actorType: "user", actorId: actor._id, action: "attendance.finalized",
        resourceType: "Attendance", resourceId: updated._id,
        before: { status: "open" },
        after: { status: "finalized", presentCount, requiredPresentCount, qualified, qualificationReason },
        metadata: { eventId: String(attendance.eventId), entryId: String(entryId) }, session
      });
      return { attendance: updated.toObject() };
    }
  }));
}

export async function getEntryAttendance({ entryId, actor }) {
  requireId(entryId, "entry identifier");
  const attendance = await Attendance.findOne({ entryId }).lean();
  if (!attendance) throw httpError("Attendance has not been opened for this entry.", 404, "NOT_FOUND");
  const entry = await Entry.findById(entryId).lean();
  const event = await Event.findById(attendance.eventId).lean();
  if (!entry || !event) throw httpError("Entry not found.", 404, "NOT_FOUND");
  const member = (entry.originalRoster || []).some(item => String(item.participantId) === String(actor._id));
  if (actor.role === "participant" && !member) throw httpError("You are not part of this submitted roster.", 403, "FORBIDDEN");
  if (actor.role === "organizer" && String(event.organizerId) !== String(actor._id)) throw httpError("You do not own this event.", 403, "FORBIDDEN");
  if (!["participant", "organizer", "admin"].includes(actor.role)) throw httpError("You cannot view this attendance record.", 403, "FORBIDDEN");
  return attendance;
}

export async function listEventEntriesForAdmin({ eventId }) {
  requireId(eventId, "event identifier");
  const event = await Event.findById(eventId).select("code title format publicationStatus cancelledAt").lean();
  if (!event) throw httpError("Event not found.", 404, "NOT_FOUND");
  const entries = await Entry.find({ eventId, active: true })
    .select("eventCode format status sequence submittedAt confirmedAt originalCaptainSnapshot originalRoster")
    .sort({ status: 1, sequence: 1 })
    .lean();
  return {
    event: { id: String(event._id), code: event.code, title: event.title, format: event.format, cancelledAt: event.cancelledAt || null },
    entries: entries.map(entry => ({
      id: String(entry._id),
      _id: String(entry._id),
      eventCode: entry.eventCode,
      format: entry.format,
      status: entry.status,
      sequence: entry.sequence,
      captainName: entry.originalCaptainSnapshot?.name || null,
      rosterNames: (entry.originalRoster || []).map(member => member.name)
    }))
  };
}
