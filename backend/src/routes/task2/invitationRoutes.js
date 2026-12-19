import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { accept, decline, list, revoke } from "../../controllers/task2/invitationController.js";

const router = Router();
router.use(authenticate, authorize("participant"));
router.get("/", list);
router.delete("/:invitationId", revoke);
router.post("/:token/accept", accept);
router.post("/:token/decline", decline);

export default router;
