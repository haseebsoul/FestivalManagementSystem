import { Router } from "express";
import {
  home,
  listEvents,
  eventDetails
} from "../controllers/publicEventController.js";

const router = Router();

router.get("/home", home);
router.get("/events", listEvents);
router.get("/events/:code", eventDetails);

export default router;
