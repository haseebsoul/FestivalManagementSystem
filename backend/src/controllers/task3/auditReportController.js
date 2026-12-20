import { listAuditLogs } from "../../services/task3/auditService.js";
import { getAdminFinancialHistory, getFinancialReport, getStatusReport } from "../../services/task3/reportService.js";

export async function auditLogs(req, res, next) {
  try { res.json({ success: true, data: await listAuditLogs({ actor: req.user, filters: req.query }) }); }
  catch (error) { next(error); }
}
export async function financialReport(req, res, next) {
  try { res.json({ success: true, data: await getFinancialReport({ actor: req.user, organizerId: req.query.organizerId || null, eventId: req.query.eventId || null }) }); }
  catch (error) { next(error); }
}
export async function statusReport(req, res, next) {
  try { res.json({ success: true, data: await getStatusReport({ actor: req.user, organizerId: req.query.organizerId || null, eventId: req.query.eventId || null }) }); }
  catch (error) { next(error); }
}

export async function financialHistory(req, res, next) {
  try {
    res.json({ success: true, data: await getAdminFinancialHistory({
      actor: req.user, entryId: req.query.entryId || null,
      paymentReference: req.query.paymentReference || null
    }) });
  } catch (error) { next(error); }
}
