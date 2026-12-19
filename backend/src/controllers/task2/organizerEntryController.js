import {
  getOrganizerEventEntryInspection,
  withdrawEntryAsOwner
} from "../../services/task2/entryService.js";

export async function inspect(req, res, next) {
  try {
    const data = await getOrganizerEventEntryInspection(req.user._id, req.params.code);
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function withdraw(req, res, next) {
  try {
    const data = await withdrawEntryAsOwner(req.user._id, req.params.code, req.params.entryId, req.body?.reason);
    res.json({ success: true, message: data.unchanged ? "Entry was already inactive." : "Entry withdrawn by event owner.", data });
  } catch (error) { next(error); }
}
