import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { submitAppeal, adminAppeals, refreshReview, decideAppeal } from "../../controllers/task3/appealController.js";
import { auditLogs, financialHistory, financialReport, statusReport } from "../../controllers/task3/auditReportController.js";

const router = Router();
router.use(authenticate);
router.post("/events/:eventId/entries/:entryId/appeals", authorize("participant"), submitAppeal);
router.get("/admin/appeals", authorize("admin"), adminAppeals);
router.post("/admin/appeals/:appealId/refresh", authorize("admin"), refreshReview);
router.post("/admin/appeals/:appealId/rule", authorize("admin"), decideAppeal);
router.get("/admin/audit", authorize("admin"), auditLogs);
router.get("/admin/reports/financial", authorize("admin"), financialReport);
router.get("/admin/reports/status", authorize("admin"), statusReport);
router.get("/admin/history", authorize("admin"), financialHistory);
export default router;
