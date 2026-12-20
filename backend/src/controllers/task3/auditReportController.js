import { listAuditLogs } from "../../services/task3/auditService.js";
import { getFinancialReport, getStatusReport } from "../../services/task3/reportService.js";

export async function auditLogs(req, res, next) {
  try { res.json({ success: true, data: await listAuditLogs({ actor: req.user, filters: req.query }) }); }
  catch (error) { next(error); }
}
export async function financialReport(req, res, next) {
  try { res.json({ success: true, data: await getFinancialReport({ actor: req.user }) }); }
  catch (error) { next(error); }
}
export async function statusReport(req, res, next) {
  try { res.json({ success: true, data: await getStatusReport({ actor: req.user }) }); }
  catch (error) { next(error); }
}
