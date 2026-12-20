import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import { StateBanner, Skeleton } from "../../../components/ui/DataPrimitives";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import AttendancePanel from "../../organizer/entries/AttendancePanel";
import "./AdminTask3Page.css";

const SECTIONS = {
  "/admin/payments": { title: "Payment verification", description: "Review participant payment submissions and settle verified invoices.", endpoint: "/task3/billing/admin/payments/pending" },
  "/admin/refunds": { title: "Refund installments", description: "Pay out remaining refund entitlements in recorded installments.", endpoint: "/task3/settlement/refunds/due" },
  "/admin/judges": { title: "Judge assignments", description: "Assign exactly three judges to a scheduled Competition before attendance opens." },
  "/admin/cancellations": { title: "Event cancellations", description: "Cancel a published event and release its venue and judge allocations." },
  "/admin/appeals": { title: "Appeals review", description: "Review and rule on participant appeals against published evaluation results.", endpoint: "/task3/admin/appeals" },
  "/admin/reports": { title: "Festival reports", description: "Review live financial and operational status reports.", endpoint: "/task3/admin/reports/financial" },
  "/admin/attendance": { title: "Attendance operations", description: "Open attendance, mark rosters and finalize qualification for any scheduled event." },
  "/admin/withdrawals": { title: "Entry withdrawals", description: "Withdraw an active entry as administrator; verified payments become fully refundable." },
  "/admin/audit": { title: "Audit log", description: "Inspect recorded administrative and operational actions.", endpoint: "/task3/admin/audit" }
};
const LINKS = [["Payments", "/admin/payments"], ["Refunds", "/admin/refunds"], ["Judges", "/admin/judges"], ["Cancellations", "/admin/cancellations"], ["Appeals", "/admin/appeals"], ["Attendance", "/admin/attendance"], ["Withdrawals", "/admin/withdrawals"], ["Reports", "/admin/reports"], ["Audit log", "/admin/audit"]];

function makeKey() {
  return globalThis.crypto?.randomUUID?.() || "admin-task3-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}
function listOf(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.records)) return value.records;
  if (Array.isArray(value?.payments)) return value.payments;
  if (Array.isArray(value?.appeals)) return value.appeals;
  if (Array.isArray(value?.logs)) return value.logs;
  return [];
}
function label(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return value.name || value.title || value.email || value._id || JSON.stringify(value);
  return String(value);
}
function formatPaisa(value) {
  return "PKR " + (Number(value || 0) / 100).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function programEvents(program) {
  const scheduled = (program?.days || []).flatMap(day => (day.sessions || []).map(item => ({ ...item, id: item.eventId, scheduled: true })));
  const unscheduled = (program?.unscheduled || []).map(item => ({ ...item, scheduled: false }));
  return [...scheduled, ...unscheduled];
}

export default function AdminTask3Page() {
  const location = useLocation();
  const section = SECTIONS[location.pathname] || SECTIONS["/admin/payments"];
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reportType, setReportType] = useState("financial");
  const [appealStatus, setAppealStatus] = useState("pending");
  const [auditAction, setAuditAction] = useState("");
  const [auditResource, setAuditResource] = useState("");
  const [program, setProgram] = useState(null);
  const [judges, setJudges] = useState([]);
  const [judgeEventId, setJudgeEventId] = useState("");
  const [selectedJudges, setSelectedJudges] = useState([]);
  const [cancelEventId, setCancelEventId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [refundForms, setRefundForms] = useState({});
  const [appealForms, setAppealForms] = useState({});
  const [entryEventId, setEntryEventId] = useState("");
  const [eventEntries, setEventEntries] = useState([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [organizers, setOrganizers] = useState([]);
  const [reportOrganizerId, setReportOrganizerId] = useState("");
  const [reportEventId, setReportEventId] = useState("");
  const [historyMode, setHistoryMode] = useState("entryId");
  const [historyQuery, setHistoryQuery] = useState("");
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const reportParams = new URLSearchParams();
  if (reportOrganizerId) reportParams.set("organizerId", reportOrganizerId);
  if (reportEventId) reportParams.set("eventId", reportEventId);
  const endpoint = location.pathname === "/admin/reports"
    ? (reportType === "financial" ? "/task3/admin/reports/financial" : "/task3/admin/reports/status")
      + (reportParams.toString() ? "?" + reportParams.toString() : "")
    : location.pathname === "/admin/appeals"
      ? "/task3/admin/appeals?status=" + encodeURIComponent(appealStatus)
      : section.endpoint;

  const load = useCallback(async (signal) => {
    setLoading(true); setError("");
    try {
      if (["/admin/judges", "/admin/cancellations", "/admin/attendance", "/admin/withdrawals"].includes(location.pathname)) {
        const requests = [apiRequest("/task3/scheduling/program", { signal })];
        if (location.pathname === "/admin/judges") requests.push(apiRequest("/admin/users?role=judge", { signal }));
        const [programResult, usersResult] = await Promise.all(requests);
        setProgram(unwrap(programResult));
        if (usersResult) {
          const users = unwrap(usersResult);
          setJudges(Array.isArray(users?.users) ? users.users : Array.isArray(users) ? users : []);
        }
        setData(null);
      } else if (location.pathname === "/admin/reports") {
        const [reportResult, usersResult] = await Promise.all([
          apiRequest(endpoint, { signal }),
          apiRequest("/admin/users?role=organizer", { signal }).catch(() => null)
        ]);
        setData(unwrap(reportResult) ?? null);
        if (usersResult) {
          const users = unwrap(usersResult);
          setOrganizers(Array.isArray(users?.users) ? users.users : Array.isArray(users) ? users : []);
        }
      } else if (endpoint) {
        const result = unwrap(await apiRequest(endpoint, { signal }));
        setData(result ?? null);
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message || "Task 3 records could not be loaded.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [endpoint, location.pathname]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const records = useMemo(() => listOf(data), [data]);
  const events = useMemo(() => programEvents(program), [program]);
  const scheduledCompetitions = events.filter(event => event.scheduled && event.format === "Competition");

  async function runAction(key, path, body) {
    setBusy(key); setError(""); setNotice("");
    try {
      const result = await apiRequest(path, {
        method: "POST",
        body: body || {},
        headers: { "Idempotency-Key": makeKey() }
      });
      setNotice(result?.message || "Operation completed.");
      await load();
      return true;
    } catch (err) {
      setError(err.message || "The operation failed.");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function paymentDecision(payment, decision) {
    const body = { expectedVersion: payment.version };
    if (decision === "reject") {
      const rejectionReason = window.prompt("Enter the rejection reason:");
      if (!rejectionReason?.trim()) return;
      body.rejectionReason = rejectionReason.trim();
    }
    await runAction(payment._id + "-" + decision, "/task3/billing/admin/payments/" + payment._id + "/" + decision, body);
  }

  async function submitRefund(invoice) {
    const form = refundForms[invoice._id] || {};
    const amountPaisa = Math.round(Number(form.amount) * 100);
    if (!Number.isInteger(amountPaisa) || amountPaisa <= 0 || !form.transactionId?.trim()) {
      setError("Enter a positive refund amount and a transaction ID.");
      return;
    }
    const entryId = invoice.entryId?._id || invoice.entryId;
    const ok = await runAction("refund-" + invoice._id, "/task3/settlement/refunds/installments", {
      entryId,
      amountPaisa,
      transactionId: form.transactionId.trim(),
      expectedInvoiceVersion: invoice.version
    });
    if (ok) setRefundForms(old => ({ ...old, [invoice._id]: {} }));
  }

  async function assignJudges() {
    if (!judgeEventId || selectedJudges.length !== 3) return;
    const ok = await runAction("assign-judges", "/task3/judges/admin/events/" + encodeURIComponent(judgeEventId) + "/assignments", { judgeIds: selectedJudges });
    if (ok) setSelectedJudges([]);
  }

  async function ruleAppeal(appeal) {
    const form = appealForms[appeal._id] || {};
    const decision = form.decision || "rejected";
    if (!form.reason?.trim()) { setError("Enter a decision reason."); return; }
    const body = { decision, decisionReason: form.reason.trim() };
    if (decision === "accepted") {
      const replacementScore = Number(form.replacementScore);
      if (!Number.isInteger(replacementScore) || replacementScore < 0 || replacementScore > 100) {
        setError("An accepted appeal needs a whole-number replacement score from 0 to 100.");
        return;
      }
      body.replacementScore = replacementScore;
    }
    await runAction("rule-" + appeal._id, "/task3/admin/appeals/" + appeal._id + "/rule", body);
  }

  async function loadHistory() {
    const value = historyQuery.trim();
    if (!value) { setError("Enter an entry ID or payment reference to look up."); return; }
    setHistoryLoading(true); setError("");
    try {
      const param = historyMode === "entryId" ? "entryId" : "paymentReference";
      setHistory(unwrap(await apiRequest("/task3/admin/history?" + param + "=" + encodeURIComponent(value))) ?? null);
    } catch (err) {
      setHistory(null);
      setError(err.message || "Financial history could not be loaded.");
    } finally { setHistoryLoading(false); }
  }

  async function loadAudit() {
    const params = new URLSearchParams();
    if (auditAction.trim()) params.set("action", auditAction.trim());
    if (auditResource.trim()) params.set("resourceType", auditResource.trim());
    setLoading(true); setError("");
    try {
      setData(unwrap(await apiRequest("/task3/admin/audit" + (params.toString() ? "?" + params.toString() : ""))) ?? null);
    } catch (err) {
      setError(err.message || "Audit records could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  async function loadEventEntries(eventId) {
    setEntryEventId(eventId); setEventEntries([]);
    if (!eventId) return;
    setEntriesLoading(true); setError("");
    try {
      const result = unwrap(await apiRequest("/task3/attendance/admin/events/" + encodeURIComponent(eventId) + "/entries"));
      setEventEntries(Array.isArray(result?.entries) ? result.entries : []);
    } catch (err) {
      setError(err.message || "Event entries could not be loaded.");
    } finally { setEntriesLoading(false); }
  }

  async function adminWithdraw(entry) {
    if (withdrawReason.trim().length < 5) { setError("Enter a withdrawal reason of at least 5 characters."); return; }
    if (!window.confirm("Withdraw this entry? Verified payments become fully refundable and the waiting list will settle.")) return;
    const ok = await runAction("withdraw-" + entry.id, "/task3/settlement/entries/" + encodeURIComponent(entry.id) + "/withdraw", { reason: withdrawReason.trim() });
    if (ok) { setWithdrawReason(""); await loadEventEntries(entryEventId); }
  }

  return (
    <DashboardLayout>
      <div className="fms-admin-task3">
        <header className="fms-workspace-heading">
          <span className="fms-mono">ADMIN / TASK 3 OPERATIONS</span>
          <h1>{section.title}.</h1>
          <p>{section.description}</p>
        </header>
        <nav aria-label="Task 3 administration" className="fms-admin-task3__nav">
          {LINKS.map(([name, to]) => (
            <Link key={to} to={to} aria-current={location.pathname === to ? "page" : undefined}>{name}</Link>
          ))}
        </nav>
        {error && <StateBanner type="error" title="Task 3 operation failed" onRetry={() => load()}>{error}</StateBanner>}
        {notice && <p role="status" className="fms-admin-task3__panel">{notice}</p>}

        {location.pathname === "/admin/cancellations" && (
          <section className="fms-admin-task3__panel">
            <h2>Cancel a published event</h2>
            <p className="fms-admin-task3__muted">This action is irreversible and cannot be reopened. Verified payments become fully refundable; venue and judge allocations are released.</p>
            {loading ? <Skeleton width="100%" height={90} /> : (
              <>
                {events.length === 0 && <StateBanner type="empty" title="No published events">There is no published event to cancel.</StateBanner>}
                <label>Event
                  <select value={cancelEventId} onChange={e => setCancelEventId(e.target.value)} required>
                    <option value="">Choose a published event</option>
                    {events.map(event => (
                      <option key={event.id} value={event.id}>{event.code} · {event.title}{event.scheduled ? "" : " (unscheduled)"}</option>
                    ))}
                  </select>
                </label>
                <label>Cancellation reason
                  <textarea rows={3} value={cancelReason} onChange={e => setCancelReason(e.target.value)} required minLength={5} placeholder="Explain why this event is being cancelled" />
                </label>
                <div>
                  <Button disabled={!cancelEventId || cancelReason.trim().length < 5 || Boolean(busy)} loading={busy === "cancel"}
                    onClick={async () => { if (window.confirm("Confirm cancellation? Venue and judge allocations will be released.")) { const ok = await runAction("cancel", "/task3/cancellations/" + encodeURIComponent(cancelEventId), { reason: cancelReason.trim() }); if (ok) { setCancelEventId(""); setCancelReason(""); } } }}>
                    Cancel event
                  </Button>
                </div>
              </>
            )}
          </section>
        )}

        {location.pathname === "/admin/judges" && (
          <section className="fms-admin-task3__panel">
            <h2>Assign three judges</h2>
            <p className="fms-admin-task3__muted">Only scheduled Competitions can receive judges, and assignments lock after the first submitted evaluation or once attendance opens. Reassigning replaces the current panel.</p>
            {loading ? <Skeleton width="100%" height={90} /> : (
              <>
                <label>Scheduled Competition
                  <select value={judgeEventId} onChange={e => setJudgeEventId(e.target.value)} required>
                    <option value="">Choose a scheduled Competition</option>
                    {scheduledCompetitions.map(event => (
                      <option key={event.id} value={event.id}>{event.code} · {event.title} · {event.venue?.name || "venue"}</option>
                    ))}
                  </select>
                </label>
                {scheduledCompetitions.length === 0 && <StateBanner type="empty" title="No scheduled Competitions">Schedule a Competition in the program before assigning judges.</StateBanner>}
                {judges.length === 0
                  ? <StateBanner type="empty" title="No judge accounts">Create judge accounts from the Users page first; at least three are required.</StateBanner>
                  : (
                    <div className="fms-admin-task3__grid">
                      {judges.map(judge => {
                        const id = judge.id || judge._id;
                        const checked = selectedJudges.includes(id);
                        return (
                          <label key={id} className="fms-admin-task3__check">
                            <input type="checkbox" checked={checked}
                              onChange={e => { if (e.target.checked && selectedJudges.length >= 3) { setError("Exactly three judges can be assigned. Uncheck one first."); return; } setError(""); setSelectedJudges(old => e.target.checked ? [...old, id] : old.filter(item => item !== id)); }} />
                            {judge.name} · {judge.email}
                          </label>
                        );
                      })}
                    </div>
                  )}
                <div className="fms-admin-task3__actions">
                  <Button disabled={!judgeEventId || selectedJudges.length !== 3 || Boolean(busy)} loading={busy === "assign-judges"} onClick={assignJudges}>
                    Assign {selectedJudges.length}/3 judges
                  </Button>
                </div>
              </>
            )}
          </section>
        )}

        {(location.pathname === "/admin/attendance" || location.pathname === "/admin/withdrawals") && (
          <section className="fms-admin-task3__panel">
            <h2>{location.pathname === "/admin/attendance" ? "Operate attendance" : "Withdraw an entry"}</h2>
            <p className="fms-admin-task3__muted">{location.pathname === "/admin/attendance"
              ? "Choose a published event, then open attendance after registration closes. Only settled entries can be marked present."
              : "Choose a published event and withdraw an active entry. This triggers waiting-list settlement and a full verified-payment refund entitlement."}</p>
            {loading ? <Skeleton width="100%" height={90} /> : (
              <>
                <label>Published event
                  <select value={entryEventId} onChange={e => loadEventEntries(e.target.value)}>
                    <option value="">Choose a published event</option>
                    {events.map(event => (
                      <option key={event.id} value={event.id}>{event.code} · {event.title}{event.scheduled ? "" : " (unscheduled)"}</option>
                    ))}
                  </select>
                </label>
                {events.length === 0 && <StateBanner type="empty" title="No published events">Publish an event before operating attendance or withdrawals.</StateBanner>}
                {entriesLoading && <Skeleton width="100%" height={80} />}
                {!entriesLoading && entryEventId && location.pathname === "/admin/attendance" && (
                  <AttendancePanel eventId={entryEventId} confirmedEntries={eventEntries.filter(entry => entry.status === "confirmed")} />
                )}
                {!entriesLoading && entryEventId && location.pathname === "/admin/withdrawals" && (
                  eventEntries.length === 0
                    ? <StateBanner type="empty" title="No active entries">This event has no confirmed or waiting entries.</StateBanner>
                    : <>
                        <label>Withdrawal reason
                          <textarea rows={2} value={withdrawReason} onChange={e => setWithdrawReason(e.target.value)} minLength={5} placeholder="Explain why the administrator is withdrawing this entry" />
                        </label>
                        {eventEntries.map(entry => (
                          <article key={entry.id} className="fms-admin-task3__row">
                            <div className="fms-admin-task3__row-main">
                              <strong>{entry.captainName || "Entry"} · {entry.format}</strong>
                              <span className="fms-admin-task3__muted">Status {entry.status} · Roster {(entry.rosterNames || []).join(", ")}</span>
                            </div>
                            <Button size="sm" variant="outline" disabled={Boolean(busy)} loading={busy === "withdraw-" + entry.id} onClick={() => adminWithdraw(entry)}>Withdraw entry</Button>
                          </article>
                        ))}
                      </>
                )}
              </>
            )}
          </section>
        )}

        {location.pathname === "/admin/reports" && (
          <>
          <div className="fms-admin-task3__actions">
            <Button variant={reportType === "financial" ? "primary" : "outline"} onClick={() => setReportType("financial")}>Financial report</Button>
            <Button variant={reportType === "status" ? "primary" : "outline"} onClick={() => setReportType("status")}>Status report</Button>
          </div>
          <section className="fms-admin-task3__panel">
            <div className="fms-admin-task3__grid">
              <label>Organizer filter
                <select value={reportOrganizerId} onChange={e => { setReportOrganizerId(e.target.value); setReportEventId(""); }}>
                  <option value="">All organizers</option>
                  {organizers.map(user => <option key={user._id || user.id} value={user._id || user.id}>{user.name} ({user.email})</option>)}
                </select>
              </label>
              <label>Event filter
                <select value={reportEventId} onChange={e => setReportEventId(e.target.value)}>
                  <option value="">All events</option>
                  {(Array.isArray(data?.byEvent) ? data.byEvent : [])
                    .filter(row => !reportOrganizerId || row.organizerId === reportOrganizerId)
                    .map(row => <option key={row.eventId} value={row.eventId}>{row.code} · {row.title}</option>)}
                </select>
              </label>
            </div>
            {(reportOrganizerId || reportEventId) && (
              <div><Button size="sm" variant="outline" onClick={() => { setReportOrganizerId(""); setReportEventId(""); }}>Clear filters</Button></div>
            )}
            <p className="fms-admin-task3__muted">Organizer and event filters combine: totals below cover only the selected organizer and event.</p>
          </section>
          <section className="fms-admin-task3__panel">
            <h2>Financial history lookup</h2>
            <div className="fms-admin-task3__grid">
              <label>Lookup by
                <select value={historyMode} onChange={e => setHistoryMode(e.target.value)}>
                  <option value="entryId">Entry ID</option>
                  <option value="paymentReference">Payment reference</option>
                </select>
              </label>
              <label>{historyMode === "entryId" ? "Entry ID" : "Payment reference"}
                <input value={historyQuery} onChange={e => setHistoryQuery(e.target.value)}
                  placeholder={historyMode === "entryId" ? "Entry identifier" : "e.g. BANK-REF-123"} />
              </label>
            </div>
            <div><Button size="sm" onClick={loadHistory} disabled={historyLoading} loading={historyLoading}>Look up history</Button></div>
            {history && (
              <div style={{ display: "grid", gap: 8 }}>
                <p className="fms-admin-task3__muted">
                  {history.event?.code} · {history.event?.title} · Organizer {history.organizer?.name || "—"} ·
                  Captain {history.entry?.captainName || "—"} · Entry status {history.entry?.status}
                </p>
                <p className="fms-admin-task3__muted">
                  Verified {formatPaisa(history.summary?.verifiedPaisa)} · Refunds paid {formatPaisa(history.summary?.refundsPaidPaisa)} ·
                  Outstanding {formatPaisa(history.summary?.refundsOutstandingPaisa)} · Net retained {formatPaisa(history.summary?.netRetainedPaisa)}
                </p>
                {(history.payments || []).map(payment => (
                  <span key={payment._id} className="fms-admin-task3__muted">
                    Payment {payment.reference} · {payment.status} · {formatPaisa(payment.amountPaisa)}
                  </span>
                ))}
                {(history.refunds || []).map(refund => (
                  <span key={refund._id} className="fms-admin-task3__muted">
                    Refund {refund.transactionId} · {formatPaisa(refund.amountPaisa)}
                  </span>
                ))}
                {(history.audit || []).map(record => (
                  <span key={record._id} className="fms-admin-task3__muted">
                    Audit {record.action} · {record.actorType}
                    {record.festivalTime ? " · " + new Date(record.festivalTime).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) + " PKT" : ""}
                  </span>
                ))}
              </div>
            )}
          </section>
          </>
        )}

        {location.pathname === "/admin/appeals" && (
          <div className="fms-admin-task3__actions">
            {["pending", "accepted", "rejected", "all"].map(status => (
              <Button key={status} size="sm" variant={appealStatus === status ? "primary" : "outline"} onClick={() => setAppealStatus(status)}>{status[0].toUpperCase() + status.slice(1)}</Button>
            ))}
          </div>
        )}

        {location.pathname === "/admin/audit" && (
          <section className="fms-admin-task3__panel">
            <div className="fms-admin-task3__grid">
              <label>Action filter<input value={auditAction} onChange={e => setAuditAction(e.target.value)} placeholder="e.g. appeal.ruled" /></label>
              <label>Resource type filter<input value={auditResource} onChange={e => setAuditResource(e.target.value)} placeholder="e.g. Appeal" /></label>
            </div>
            <div><Button size="sm" variant="outline" onClick={loadAudit} disabled={loading}>Apply filters</Button></div>
          </section>
        )}

        {!["/admin/cancellations", "/admin/judges", "/admin/attendance", "/admin/withdrawals"].includes(location.pathname) && (
          <section className="fms-admin-task3__panel">
            <div className="fms-admin-task3__actions" style={{ justifyContent: "space-between" }}>
              <h2>{location.pathname === "/admin/reports" ? (reportType === "financial" ? "Financial summary" : "Operational status") : section.title + " records"}</h2>
              <span className="fms-admin-task3__actions">
                {location.pathname === "/admin/payments" && (
                  <Button size="sm" variant="outline" disabled={Boolean(busy)} loading={busy === "backfill"}
                    onClick={() => runAction("backfill", "/task3/billing/admin/invoices/backfill", {})}>
                    Backfill missing invoices
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => load()} disabled={loading}>Refresh</Button>
              </span>
            </div>
            {loading ? <Skeleton width="100%" height={100} /> : error ? null
              : location.pathname === "/admin/reports" ? <ReportView data={data} financial={reportType === "financial"} />
              : location.pathname === "/admin/payments" ? (
                records.length === 0
                  ? <StateBanner type="empty" title="No pending payments">All submitted payments have been reviewed.</StateBanner>
                  : records.map(payment => (
                    <article key={payment._id} className="fms-admin-task3__row">
                      <div className="fms-admin-task3__row-main">
                        <strong>{label(payment.entryId?.originalCaptainSnapshot?.name || payment.reference)}</strong>
                        <span className="fms-admin-task3__muted">
                          {payment.entryId?.eventCode || "Event"} · {formatPaisa(payment.amountPaisa)} · Reference {payment.reference}
                          {payment.invoiceId && typeof payment.invoiceId === "object" ? " · Invoice total " + formatPaisa(payment.invoiceId.totalPaisa) : ""}
                        </span>
                      </div>
                      <div className="fms-admin-task3__actions">
                        <Button size="sm" disabled={Boolean(busy)} loading={busy === payment._id + "-verify"} onClick={() => paymentDecision(payment, "verify")}>Verify</Button>
                        <Button size="sm" variant="outline" disabled={Boolean(busy)} loading={busy === payment._id + "-reject"} onClick={() => paymentDecision(payment, "reject")}>Reject</Button>
                      </div>
                    </article>
                  ))
              )
              : location.pathname === "/admin/refunds" ? (
                records.length === 0
                  ? <StateBanner type="empty" title="No refunds due">Every refund entitlement has been paid out.</StateBanner>
                  : records.map(invoice => {
                    const form = refundForms[invoice._id] || {};
                    return (
                      <article key={invoice._id} className="fms-admin-task3__row">
                        <div className="fms-admin-task3__row-main">
                          <strong>{label(invoice.entryId?.originalCaptainSnapshot?.name)} · {invoice.eventId?.code || invoice.entryId?.eventCode}</strong>
                          <span className="fms-admin-task3__muted">
                            Entitlement {formatPaisa(invoice.refundEntitlementPaisa)} · Paid {formatPaisa(invoice.refundedPaisa)} · Remaining {formatPaisa(invoice.remainingRefundPaisa)}
                            {invoice.withdrawalType ? " · " + invoice.withdrawalType : ""}
                          </span>
                          <div className="fms-admin-task3__grid">
                            <label>Installment amount (PKR)
                              <input type="number" min="0.01" step="0.01" value={form.amount || ""}
                                onChange={e => setRefundForms(old => ({ ...old, [invoice._id]: { ...form, amount: e.target.value } }))} />
                            </label>
                            <label>Transaction ID
                              <input value={form.transactionId || ""} maxLength={120}
                                onChange={e => setRefundForms(old => ({ ...old, [invoice._id]: { ...form, transactionId: e.target.value } }))} />
                            </label>
                          </div>
                        </div>
                        <Button size="sm" disabled={Boolean(busy)} loading={busy === "refund-" + invoice._id} onClick={() => submitRefund(invoice)}>Record installment</Button>
                      </article>
                    );
                  })
              )
              : location.pathname === "/admin/appeals" ? (
                records.length === 0
                  ? <StateBanner type="empty" title="No appeals">There are no {appealStatus} appeals.</StateBanner>
                  : records.map(appeal => {
                    const form = appealForms[appeal._id] || {};
                    return (
                      <article key={appeal._id} className="fms-admin-task3__row">
                        <div className="fms-admin-task3__row-main">
                          <strong>{label(appeal.eventId?.title || appeal.eventId?.code)} · {label(appeal.captainId?.name)}</strong>
                          <span className="fms-admin-task3__muted">
                            Status {appeal.status} · Criterion {appeal.criterion} · {appeal.challengeReason}
                            {appeal.decisionReason ? " · Decision: " + appeal.decisionReason : ""}
                          </span>
                          {appeal.status === "pending" && (
                            <div className="fms-admin-task3__grid">
                              <label>Decision
                                <select value={form.decision || "rejected"}
                                  onChange={e => setAppealForms(old => ({ ...old, [appeal._id]: { ...form, decision: e.target.value } }))}>
                                  <option value="rejected">Reject appeal</option>
                                  <option value="accepted">Accept appeal</option>
                                </select>
                              </label>
                              {(form.decision || "rejected") === "accepted" && (
                                <label>Replacement score (0–100)
                                  <input type="number" min="0" max="100" step="1" value={form.replacementScore || ""}
                                    onChange={e => setAppealForms(old => ({ ...old, [appeal._id]: { ...form, replacementScore: e.target.value } }))} />
                                </label>
                              )}
                              <label>Decision reason
                                <input value={form.reason || ""} maxLength={1000}
                                  onChange={e => setAppealForms(old => ({ ...old, [appeal._id]: { ...form, reason: e.target.value } }))} />
                              </label>
                            </div>
                          )}
                        </div>
                        {appeal.status === "pending" && (
                          <div className="fms-admin-task3__actions">
                            <Button size="sm" variant="outline" disabled={Boolean(busy)} loading={busy === "refresh-" + appeal._id}
                              onClick={() => runAction("refresh-" + appeal._id, "/task3/admin/appeals/" + appeal._id + "/refresh", {})}>Refresh review</Button>
                            <Button size="sm" disabled={Boolean(busy)} loading={busy === "rule-" + appeal._id} onClick={() => ruleAppeal(appeal)}>Record ruling</Button>
                          </div>
                        )}
                      </article>
                    );
                  })
              )
              : (
                records.length === 0
                  ? <StateBanner type="empty" title="No audit records">No audit records match the current filters.</StateBanner>
                  : records.map(record => (
                    <article key={record._id} className="fms-admin-task3__row">
                      <div className="fms-admin-task3__row-main">
                        <strong>{record.action}</strong>
                        <span className="fms-admin-task3__muted">
                          {record.actorLabel || "User"} · {record.resourceType} {record.resourceId}
                          {record.festivalTime ? " · " + new Date(record.festivalTime).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) + " PKT" : ""}
                        </span>
                      </div>
                      <span className="fms-admin-task3__muted">
                        {record.actorType}
                        {record.before ? " · Before: " + JSON.stringify(record.before) : ""}
                        {record.after ? " · After: " + JSON.stringify(record.after) : ""}
                      </span>
                    </article>
                  ))
              )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}

function ReportView({ data, financial }) {
  if (!data) return <StateBanner type="empty" title="No report data">The report returned no data.</StateBanner>;
  const totals = data.totals || {};
  const rows = Array.isArray(data.byEvent) ? data.byEvent : [];
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <p className="fms-admin-task3__muted">
        Generated {data.generatedAt ? new Date(data.generatedAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }) + " PKT" : "—"}
      </p>
      {financial && totals.invoicedPaisa !== undefined && (
        <div className="fms-admin-task3__kpis">
          {[["Invoiced", formatPaisa(totals.invoicedPaisa)],
            ["Verified receipts", formatPaisa(totals.verifiedReceiptsPaisa ?? totals.verifiedPaisa)],
            ["Pending (not counted)", formatPaisa(totals.pendingPaisa)],
            ["Refunds paid", formatPaisa(totals.refundsPaidPaisa ?? totals.refundedPaisa)],
            ["Refunds outstanding", formatPaisa(totals.refundsOutstandingPaisa)],
            ["Net retained", formatPaisa(totals.netRetainedPaisa)],
            ["Settled invoices", String(rows.reduce((sum, row) => sum + Number(row.invoiceCounts?.settled || 0), 0))]]
            .map(([label, value]) => (
              <div key={label} className="fms-admin-task3__kpi"><span>{label}</span><strong>{value}</strong></div>
            ))}
        </div>
      )}
      <div className="fms-admin-task3__table-wrap">
        <table>
          <thead>
            <tr>
              <th>Event</th><th>Status</th>
              <th>Entries (confirmed/waiting/withdrawn/expired)</th>
              {financial && <><th>Invoiced</th><th>Verified receipts</th><th>Pending (not counted)</th><th>Refunds paid</th><th>Refunds outstanding</th><th>Net retained</th></>}
              <th>Invoices (pending/settled/void)</th><th>Payments (pending/verified/rejected/void)</th><th>Refund installments</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.eventId}>
                <td>{row.code} · {row.title}</td>
                <td>{row.cancelledAt ? "Cancelled" : row.publicationStatus}</td>
                <td>{row.entryCounts?.confirmed ?? 0}/{row.entryCounts?.waiting ?? 0}/{row.entryCounts?.withdrawn ?? 0}/{row.entryCounts?.expired ?? 0}</td>
                {financial && <><td>{formatPaisa(row.invoicedPaisa)}</td><td>{formatPaisa(row.verifiedReceiptsPaisa ?? row.verifiedPaisa)}</td><td>{formatPaisa(row.pendingPaisa)}</td><td>{formatPaisa(row.refundsPaidPaisa ?? row.refundedPaisa)}</td><td>{formatPaisa(row.refundsOutstandingPaisa)}</td><td>{formatPaisa(row.netRetainedPaisa)}</td></>}
                <td>{row.invoiceCounts?.pending ?? 0}/{row.invoiceCounts?.settled ?? 0}/{row.invoiceCounts?.void ?? 0}</td>
                <td>{row.paymentCounts?.pending ?? 0}/{row.paymentCounts?.verified ?? 0}/{row.paymentCounts?.rejected ?? 0}/{row.paymentCounts?.void ?? 0}</td>
                <td>{row.refundInstallmentCount ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 0 && <StateBanner type="empty" title="No events in report">No events have been created yet.</StateBanner>}
      <details className="fms-admin-task3__raw"><summary>Raw report JSON</summary><pre>{JSON.stringify(data, null, 2)}</pre></details>
    </div>
  );
}
