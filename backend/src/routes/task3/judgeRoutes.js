import {Router} from "express";import {authenticate} from "../../middleware/authenticate.js";import {authorize} from "../../middleware/authorize.js";import {assign,eligibleEntries,submit,workspace} from "../../controllers/task3/judgeController.js";
const router=Router();router.use(authenticate);
router.post("/admin/events/:eventId/assignments",authorize("admin"),assign);
router.get("/my/assignments",authorize("judge"),workspace);
router.get("/events/:eventId/eligible-entries",authorize("judge"),eligibleEntries);
router.post("/entries/:entryId/evaluations/submit",authorize("judge"),submit);
export default router;
