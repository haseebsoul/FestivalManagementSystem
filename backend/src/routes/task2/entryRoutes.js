import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  allowance,
  availability,
  entries,
  overview,
  submit,
  withdraw
} from "../../controllers/task2/entryController.js";

const router = Router();
router.use(authenticate, authorize("participant"));

router.get("/overview", overview);
router.get("/events/:code/availability", availability);
router.get("/entries", entries);
router.get("/allowance", allowance);
router.post("/events/:code/entries", submit);
router.post("/entries/:entryId/withdraw", withdraw);

export default router;
