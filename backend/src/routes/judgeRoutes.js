import { Router } from "express";
import { getJudgeIdentity } from "../controllers/judgeController.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = Router();

router.use(authenticate, authorize("judge"));

router.get("/me", getJudgeIdentity);

export default router;
