import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { inspect, withdraw } from "../../controllers/task2/organizerEntryController.js";

const router = Router();
router.use(authenticate, authorize("organizer"));
router.get("/events/:code/entries", inspect);
router.post("/events/:code/entries/:entryId/withdraw", withdraw);
export default router;
