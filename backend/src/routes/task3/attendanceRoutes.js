import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { adminEventEntries, finalize, mark, open, view } from "../../controllers/task3/attendanceController.js";

const router = Router();
router.use(authenticate);
router.get("/admin/events/:eventId/entries", authorize("admin"), adminEventEntries);
router.get("/entries/:entryId", authorize("participant", "organizer", "admin"), view);
router.post("/events/:eventId/open", authorize("organizer", "admin"), open);
router.patch("/entries/:entryId/marks", authorize("organizer", "admin"), mark);
router.post("/entries/:entryId/finalize", authorize("organizer", "admin"), finalize);
export default router;
