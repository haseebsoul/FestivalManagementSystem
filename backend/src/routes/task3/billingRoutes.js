import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { backfill, pending, reject, statement, submit, verify } from "../../controllers/task3/billingController.js";

const router = Router();
router.use(authenticate);
router.get("/statements/:entryId", authorize("participant"), statement);
router.post("/entries/:entryId/payments", authorize("participant"), submit);
router.get("/admin/payments/pending", authorize("admin"), pending);
router.post("/admin/payments/:paymentId/verify", authorize("admin"), verify);
router.post("/admin/payments/:paymentId/reject", authorize("admin"), reject);
router.post("/admin/invoices/backfill", authorize("admin"), backfill);

export default router;
