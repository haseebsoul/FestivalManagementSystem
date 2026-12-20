import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { issueRefund } from "../../controllers/task3/settlementTask3Controller.js";
import { adminWithdraw } from "../../controllers/task2/entryController.js";

const router = Router();
router.use(authenticate, authorize("admin"));
router.post("/refunds/installments", issueRefund);
router.post("/entries/:entryId/withdraw", adminWithdraw);
export default router;
