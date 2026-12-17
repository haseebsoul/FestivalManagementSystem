import { Router } from "express";

import {
  advanceClock,
  getFestival,
  updateFestival
} from "../controllers/festivalController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  clockAdvanceRules,
  festivalConfigurationRules,
  validateFestivalRequest
} from "../validators/festivalValidators.js";

const router = Router();

router.use(authenticate, authorize("admin"));

router.get("/", getFestival);

router.put(
  "/",
  festivalConfigurationRules,
  validateFestivalRequest,
  updateFestival
);

router.patch(
  "/clock",
  clockAdvanceRules,
  validateFestivalRequest,
  advanceClock
);

export default router;