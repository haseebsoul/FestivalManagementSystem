import {
  finalizeEntryAttendance,
  getEntryAttendance,
  listEventEntriesForAdmin,
  markEntryAttendance,
  openEventAttendance
} from "../../services/task3/attendanceService.js";

export async function open(req, res, next) {
  try {
    const data = await openEventAttendance({ eventId: req.params.eventId, actor: req.user, idempotencyKey: req.get("Idempotency-Key") });
    res.status(data.idempotentReplay ? 200 : 201).json({ success: true, message: "Attendance opened and rosters locked.", data });
  } catch (error) { next(error); }
}
export async function mark(req, res, next) {
  try {
    const data = await markEntryAttendance({
      entryId: req.params.entryId, actor: req.user, participantId: req.body?.participantId,
      status: req.body?.status, expectedVersion: req.body?.expectedVersion,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.json({ success: true, message: "Attendance updated.", data });
  } catch (error) { next(error); }
}
export async function finalize(req, res, next) {
  try {
    const data = await finalizeEntryAttendance({
      entryId: req.params.entryId, actor: req.user, expectedVersion: req.body?.expectedVersion,
      idempotencyKey: req.get("Idempotency-Key")
    });
    res.json({ success: true, message: "Attendance finalized.", data });
  } catch (error) { next(error); }
}
export async function view(req, res, next) {
  try { res.json({ success: true, data: await getEntryAttendance({ entryId: req.params.entryId, actor: req.user }) }); }
  catch (error) { next(error); }
}

export async function adminEventEntries(req, res, next) {
  try { res.json({ success: true, data: await listEventEntriesForAdmin({ eventId: req.params.eventId }) }); }
  catch (error) { next(error); }
}
