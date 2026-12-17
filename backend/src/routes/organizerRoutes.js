import { organizerDashboard } from "../controllers/organizerDashboardController.js";
import { Router } from "express";

import {
  createOrganizerEvent,
  getEvent,
  listOrganizerEvents,
  publish,
  saveEvent,
  unpublish
} from "../controllers/eventController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  createEventRules,
  updateEventRules,
  validateEventRequest
} from "../validators/eventValidators.js";

const router = Router();

router.use(authenticate, authorize("organizer"));

router.get("/dashboard", organizerDashboard);

router.get("/events", listOrganizerEvents);

router.post(
  "/events",
  createEventRules,
  validateEventRequest,
  createOrganizerEvent
);

router.get("/events/:id", getEvent);

router.put(
  "/events/:id",
  updateEventRules,
  validateEventRequest,
  saveEvent
);

router.patch("/events/:id/publish", publish);

router.patch("/events/:id/unpublish", unpublish);

export default router;

