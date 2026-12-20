import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { ArrowClockwise, Clock, Scroll, WarningCircle } from "@phosphor-icons/react";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import BillingStatementCard from "./BillingStatementCard";
import { PktTime, Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import { getParticipantEntries, unwrapTask2, withdrawParticipantEntry, describeTask2Conflict } from "../../../services/task2Api";
import { getId, getUserId, isOfflineError, statusLabel } from "../../../utils/task2Ui";
import { useAuth } from "../../../context/AuthContext";
import "./EntryHistoryPage.css";

export default function EntryHistoryPage() {
  const { user } = useAuth();
  const reduceMotion = useReducedMotion();
  const [entries, setEntries] = useState([]);
  const [legacy, setLegacy] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [mutationError, setMutationError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const userId = getUserId(user);

  const loadHistory = useCallback(async () => {
    setLoading(true); setError(""); setOffline(false);
    try {
      const response = await getParticipantEntries();
      const data = unwrapTask2(response) || {};
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setLegacy(Array.isArray(data.legacyRegistrations) ? data.legacyRegistrations : []);
    } catch (requestError) {
      setEntries([]); setLegacy([]);
      setError(requestError.message || "Entry history could not be loaded.");
      setOffline(isOfflineError(requestError));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const history = useMemo(() => [
    ...entries.filter(entry => entry && typeof entry === "object").map(entry => ({ ...entry, _legacy: false, _time: entry.submittedAt })),
    ...legacy.filter(entry => entry && typeof entry === "object").map(entry => ({ ...entry, _legacy: true, _time: entry.registeredAt }))
  ].sort((a, b) => new Date(b._time || 0) - new Date(a._time || 0)), [entries, legacy]);

  async function withdraw() {
    if (!selected || busy) return;
    setBusy(true); setMutationError(null);
    try {
      const response = await withdrawParticipantEntry(getId(selected), reason.trim() || undefined);
      const data = unwrapTask2(response);
      window.dispatchEvent(new Event("task2:notifications-updated"));
      setSelected(null); setReason("");
      await loadHistory();
      toast.success(data?.unchanged ? "This entry was already inactive." : "Entry withdrawn.");
    } catch (requestError) {
      setMutationError(describeTask2Conflict(requestError, "The entry could not be withdrawn."));
      if ([403, 409, 422].includes(requestError.status)) await loadHistory();
    } finally { setBusy(false); }
  }

  // Billing uses Task 2 entry IDs. Task 3 registration IDs are not invoice IDs.
  const billableEntries = useMemo(
    () => history.filter(entry => {
      const status = String(entry.status || "").toLowerCase();
      return !entry._legacy && (status === "confirmed" || Boolean(entry.confirmedAt));
    }),
    [history]
  );

  const MotionArticle = motion.article;
  return (
    <DashboardLayout>
      <div className="fms-task2-page fms-task2-history">
        <header className="fms-task2-heading">
          <span className="fms-mono">PARTICIPANT / ENTRY HISTORY</span>
          <h1>Your festival entries.</h1>
          <p>Review the recorded entry lifecycle, original roster and server timestamps. Legacy Task 1 registrations remain clearly separated.</p>
        </header>
        {mutationError && <StateBanner type="error" title={mutationError.title} onRetry={loadHistory}>{mutationError.message}</StateBanner>}
        <section
        className="fms-task2-section fms-task2-billing"
        id="billing"
        aria-labelledby="fms-task2-billing-title"
      >
        <div className="fms-task2-section-head">
          <div>
            <span className="fms-mono">PAYMENT RECORDS</span>
            <h2 id="fms-task2-billing-title">Invoices &amp; payments</h2>
          </div>
        </div>

        <p className="fms-task2-billing-intro">
          Statements are available for confirmed Task 2 entries. The original
          captain submits the full outstanding balance; an administrator
          verifies the payment.
        </p>

        {billableEntries.length === 0 && (
          <StateBanner type="empty" title="No confirmed invoices yet">
            An invoice appears here after one of your Task 2 entries is confirmed.
          </StateBanner>
        )}

        {billableEntries.length > 0 && (
          <div className="fms-task2-billing-list">
            {billableEntries.map(entry => (
              <BillingStatementCard
                key={getId(entry)}
                entry={entry}
                userId={userId}
              />
            ))}
          </div>
        )}
      </section>
      <section className="fms-task2-section" aria-labelledby="fms-task2-history-title">
          <div className="fms-task2-section-head">
            <div><span className="fms-mono">ALL RECORDS</span><h2 id="fms-task2-history-title">Entry timeline</h2></div>
            <Button variant="outline" size="sm" onClick={loadHistory} disabled={loading}>Refresh</Button>
          </div>
          {loading && <div className="fms-task2-skeletons" aria-label="Loading entry history"><Skeleton height={18} width="28%"/><Skeleton height={120}/><Skeleton height={120}/></div>}
          {!loading && error && <StateBanner type={offline ? "offline" : "error"} title={offline ? "Entry service is unreachable" : "Entry history is unavailable"} onRetry={loadHistory}>{error}</StateBanner>}
          {!loading && !error && history.length === 0 && <StateBanner type="empty" title="No entry history yet">Your confirmed and waiting entries will appear here after the Task 2 entry service records them.</StateBanner>}
          {!loading && !error && history.length > 0 && (
            <div className="fms-task2-history-list">
              {history.map((entry, index) => {
                const id = getId(entry);
                const isActive = !entry._legacy && (entry.status === "confirmed" || entry.status === "waiting");
                const canWithdraw = isActive && getId(entry.originalCaptainId) === userId;
                return (
                  <MotionArticle
                    className="fms-task2-history-item"
                    key={id || index}
                    initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduceMotion ? 0.15 : 0.22, delay: Math.min(index * 0.025, 0.15) }}
                  >
                    <div className="fms-task2-history-item__rail" aria-hidden="true"><span/></div>
                    <div className="fms-task2-history-item__content">
                      <div className="fms-task2-history-item__top">
                        <div><span className="fms-mono">{entry.eventCode || "EVENT"}</span><h3>{entry.title || (entry.format === "Competition" ? "Competition entry" : "Festival entry")}</h3></div>
                        <StatusBadge status={entry._legacy ? "Legacy Task 1" : statusLabel(entry.status)}/>
                      </div>
                      <div className="fms-task2-history-item__facts">
                        <span>{entry._legacy ? "Legacy registration" : entry.format === "Competition" ? "Competition team entry" : "Individual Workshop entry"}</span>
                        {entry.sequence !== undefined && <span>Sequence <code>{entry.sequence}</code></span>}
                        {entry.teamId && <span>Team reference <code>{String(entry.teamId).slice(-8)}</code></span>}
                      </div>
                      {!entry._legacy && Array.isArray(entry.originalRoster) && entry.originalRoster.length > 0 && (
                        <div className="fms-task2-history-roster">
                          <strong>Original roster</strong>
                          {entry.originalRoster.map(member => (
                            <span key={getId(member?.participantId) || `member-${index}`}>
                              {member.name || "Participant"}{getId(member.participantId) === getId(entry.originalCaptainId) ? " · Captain" : ""} · Division {member.division || "—"}
                            </span>
                          ))}
                        </div>
                      )}
                      {entry._legacy && <p className="fms-task2-history-legacy">Legacy Task 1 record. No Task 2 team roster or captain is available for this historical registration.</p>}
                      <div className="fms-task2-history-item__times">
                        {entry._time && <span>Submitted <PktTime value={entry._time}/></span>}
                        {entry.confirmedAt && <span>Confirmed <PktTime value={entry.confirmedAt}/></span>}
                        {entry.withdrawnAt && <span>Withdrawn <PktTime value={entry.withdrawnAt}/></span>}
                        {entry.expiredAt && <span>Expired <PktTime value={entry.expiredAt}/></span>}
                      </div>
                      {entry.withdrawalReason && <div className="fms-task2-history-reason"><strong>Withdrawal reason</strong><p>{entry.withdrawalReason}</p></div>}
                      {canWithdraw && <div className="fms-task2-history-item__actions"><Button variant="outline" size="sm" onClick={() => {setSelected(entry);setReason("");}}>Withdraw active entry</Button></div>}
                    </div>
                  </MotionArticle>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(selected)}
        title="Withdraw this entry?"
        confirmLabel="Withdraw entry"
        danger
        confirmDisabled={busy}
        confirmLoading={busy}
        onClose={() => !busy && setSelected(null)}
        onConfirm={withdraw}
      >
        <p>This is a final action for the current entry. You may provide an optional reason. If it is Confirmed, a place is released and the server may promote an eligible waiting claim. A new request would receive a new entry record.</p>
        <label className="fms-task2-dialog-label" htmlFor="fms-task2-withdraw-reason">Withdrawal reason (optional)</label>
        <textarea id="fms-task2-withdraw-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={1000} placeholder="Explain why you are withdrawing this entry."/>
      </ConfirmDialog>
    </DashboardLayout>
  );
}
