import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { judgeQueue, saveDraft, submit, organizerPreview, publish, publicResults } from "../../controllers/task3/evaluationController.js";

const router = Router();
router.get("/public/:eventCode", publicResults);
router.use(authenticate);
router.get("/my", authorize("judge"), judgeQueue);
router.put("/entries/:entryId/draft", authorize("judge"), saveDraft);
router.post("/entries/:entryId/submit", authorize("judge"), submit);
router.get("/events/:eventId/preview", authorize("organizer"), organizerPreview);
router.post("/events/:eventId/publish", authorize("organizer"), publish);
export default router;
