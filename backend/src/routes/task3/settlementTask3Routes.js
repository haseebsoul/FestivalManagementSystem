import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { issueRefund, refundDue } from "../../controllers/task3/settlementTask3Controller.js";
import { adminWithdraw } from "../../controllers/task2/entryController.js";

const router = Router();
router.use(authenticate, authorize("admin"));
router.get("/refunds/due", refundDue);
router.post("/refunds/installments", issueRefund);
router.post("/entries/:entryId/withdraw", adminWithdraw);
export default router;
