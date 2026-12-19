import { Router } from "express";
import { dashboard, getProfile, updateProfile } from "../controllers/participantController.js";
import { rejectLegacyRegistration } from "../controllers/task2/legacyRegistrationController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { profileUpdateRules, validateParticipantRequest } from "../validators/participantValidators.js";

const router = Router();
router.use(authenticate, authorize("participant"));
router.get("/dashboard", dashboard);
router.get("/profile", getProfile);
router.patch("/profile", profileUpdateRules, validateParticipantRequest, updateProfile);

// Task 2 owns all new registration writes; the legacy write path fails closed.
router.post("/events/:code/register", rejectLegacyRegistration);

export default router;
