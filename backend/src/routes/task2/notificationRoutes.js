import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { list, markAllRead, markRead } from "../../controllers/task2/notificationController.js";

const router = Router();
router.use(authenticate, authorize("participant"));
router.get("/", list);
router.patch("/read-all", markAllRead);
router.patch("/:notificationId/read", markRead);
export default router;
