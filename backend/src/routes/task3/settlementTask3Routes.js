import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { issueRefund } from "../../controllers/task3/settlementTask3Controller.js";

const router = Router();
router.use(authenticate, authorize("admin"));
router.post("/refunds/installments", issueRefund);
export default router;
