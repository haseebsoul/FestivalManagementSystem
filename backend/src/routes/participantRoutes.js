import { Router } from "express";

import {
  dashboard,
  getProfile,
  updateProfile,
  registerEvent
} from "../controllers/participantController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  profileUpdateRules,
  validateParticipantRequest
} from "../validators/participantValidators.js";

const router = Router();

router.use(authenticate, authorize("participant"));

router.get("/dashboard", dashboard);
router.get("/profile", getProfile);

router.patch(
  "/profile",
  profileUpdateRules,
  validateParticipantRequest,
  updateProfile
);

router.post("/events/:code/register", registerEvent);

export default router;
