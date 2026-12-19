import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  create,
  getOne,
  leave,
  listTeams,
  transferCaptain
} from "../../controllers/task2/teamController.js";

const router = Router();
router.use(authenticate, authorize("participant"));

router.get("/", listTeams);
router.post("/", create);
router.get("/:teamId", getOne);
router.post("/:teamId/leave", leave);
router.patch("/:teamId/captain", transferCaptain);

export default router;
