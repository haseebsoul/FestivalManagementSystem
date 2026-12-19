import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { motion, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import { ArrowClockwise, EnvelopeSimple, ShieldWarning, CheckCircle, XCircle } from "@phosphor-icons/react";
import DashboardLayout from "../../../../layouts/dashboard/DashboardLayout";
import Button from "../../../../components/ui/Button";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import { PktTime, Skeleton, StateBanner, StatusBadge } from "../../../../components/ui/DataPrimitives";
import {
  acceptParticipantInvitation, declineParticipantInvitation, getParticipantInvitations,
  revokeParticipantInvitation, unwrapTask2
} from "../../../../services/task2Api";
import { getId, getUserId, invitationConflictMessage, isOfflineError, statusLabel } from "../../../../utils/task2Ui";
import { useAuth } from "../../../../context/AuthContext";
import "./InvitationsPage.css";

export default function InvitationsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const [direction, setDirection] = useState("received");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [token, setToken] = useState("");
  const [tokenMessage, setTokenMessage] = useState("");
  const [tokenError, setTokenError] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const currentUserId = getUserId(user);

  function refreshNotificationBadge() { window.dispatchEvent(new Event("task2:notifications-updated")); }

  useEffect(() => {
    const value = searchParams.get("token");
    if (value) setToken(value);
  }, [searchParams]);

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setError("");
    setOffline(false);
    try {
      const response = await getParticipantInvitations("all");
      const data = unwrapTask2(response);
      setItems(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setItems([]);
      setError(requestError.message || "Invitations could not be loaded.");
      setOffline(isOfflineError(requestError));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadInvitations(); }, [loadInvitations]);

  function removeTokenFromAddress() {
    const next = new URL(window.location.href);
    next.searchParams.delete("token");
    window.history.replaceState(window.history.state, "", next.pathname + next.search + next.hash);
    setToken("");
  }

  async function respondToToken(action) {
    if (!token || busyKey) return;
    setBusyKey("token");
    setTokenMessage("");
    setTokenError(false);
    try {
      if (action === "accept") await acceptParticipantInvitation(token);
      else await declineParticipantInvitation(token);
      refreshNotificationBadge();
      removeTokenFromAddress();
      setTokenMessage(action === "accept"
        ? "Invitation accepted. The accepted roster is now part of your Teams workspace."
        : "Invitation declined. The outcome is saved in invitation history.");
      toast.success(action === "accept" ? "Invitation accepted." : "Invitation declined.");
      await loadInvitations();
    } catch (requestError) {
      if ([400, 404, 409].includes(requestError.status)) removeTokenFromAddress();
      setTokenError(true);
      setTokenMessage(invitationConflictMessage(requestError));
      await loadInvitations();
    } finally { setBusyKey(""); }
  }

  async function revoke() {
    if (!revokeTarget || busyKey) return;
    const id = getId(revokeTarget);
    setBusyKey("revoke:" + id);
    try {
      await revokeParticipantInvitation(id);
      refreshNotificationBadge();
      setRevokeTarget(null);
      await loadInvitations();
      toast.success("Invitation revoked.");
    } catch (requestError) {
      setTokenError(true);
      setTokenMessage(invitationConflictMessage(requestError));
      await loadInvitations();
    } finally { setBusyKey(""); }
  }

  const filtered = items.filter(item => direction === "all" || item.direction === direction);
  const MotionSection = motion.section;

  return (
    <DashboardLayout>
      <div className="fms-task2-page fms-task2-invitations">
        <header className="fms-task2-heading">
          <span className="fms-mono">PARTICIPANT / INVITATIONS</span>
          <h1>Team invitations.</h1>
          <p>Review received and sent Competition invitations. Outcomes are retained by the festival service.</p>
        </header>

        {token && (
          <MotionSection
            className="fms-task2-token-panel"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0.15 : 0.24 }}
          >
            <div className="fms-task2-token-panel__title">
              <EnvelopeSimple size={26} weight="duotone"/>
              <div><span className="fms-mono">EMAIL INVITATION LINK</span><h2>Invitation action required</h2></div>
            </div>
            <p>The invitation token is held only for this action and is never displayed. The server validates recipient identity, token use, roster capacity and registration state when you respond.</p>
            <div className="fms-task2-token-panel__actions">
              <Button loading={busyKey === "token"} disabled={Boolean(busyKey)} onClick={() => respondToToken("accept")} iconAfter="check">Accept invitation</Button>
              <Button variant="outline" loading={busyKey === "token"} disabled={Boolean(busyKey)} onClick={() => respondToToken("decline")}>Decline</Button>
            </div>
            {tokenMessage && <div className={tokenError ? "fms-task2-token-result is-error" : "fms-task2-token-result"} role={tokenError ? "alert" : "status"}>{tokenError ? <ShieldWarning size={18} weight="duotone"/> : <CheckCircle size={18} weight="duotone"/>}<span>{tokenMessage}</span></div>}
            <small>When an action succeeds, the token is removed from the address bar. The API has no read-only token preview, so the invitation state is established by the response to your action.</small>
          </MotionSection>
        )}

        <section className="fms-task2-section" aria-labelledby="fms-task2-invitations-title">
          <div className="fms-task2-section-head">
            <div><span className="fms-mono">INVITATION RECORDS</span><h2 id="fms-task2-invitations-title">Your invitation history</h2></div>
            <Button variant="outline" size="sm" onClick={loadInvitations} disabled={loading}>Refresh</Button>
          </div>

          <div className="fms-task2-filter-tabs" role="group" aria-label="Filter invitations">
            {["received", "sent", "all"].map(value => (
              <button type="button" key={value} className={direction === value ? "is-active" : ""} aria-pressed={direction === value} onClick={() => setDirection(value)}>{value === "all" ? "All" : value[0].toUpperCase() + value.slice(1)}</button>
            ))}
          </div>

          {loading && <div className="fms-task2-skeletons" aria-label="Loading invitations"><Skeleton height={20} width="30%"/><Skeleton height={86}/><Skeleton height={86}/></div>}
          {!loading && error && <StateBanner type={offline ? "offline" : "error"} title={offline ? "Invitation service is unreachable" : "Invitations could not be loaded"} onRetry={loadInvitations}>{error}</StateBanner>}
          {!loading && !error && filtered.length === 0 && (
            <StateBanner type="empty" title={direction === "sent" ? "No sent invitations" : direction === "received" ? "No received invitations" : "No invitation records"}>
              Invitations from and to registered participants will appear here after the server creates them.
              <Button as={Link} to="/participant/teams" variant="outline" size="sm">Open Teams</Button>
            </StateBanner>
          )}
          {!loading && !error && filtered.length > 0 && (
            <div className="fms-task2-invitation-list">
              {filtered.map(item => {
                const id = getId(item);
                const received = item.direction === "received";
                const isSender = getId(item.senderId) === currentUserId;
                return (
                  <article className="fms-task2-invitation" key={id}>
                    <div className="fms-task2-invitation__main">
                      <div className="fms-task2-invitation__identity">
                        <span className="fms-mono">{item.eventCode || "COMPETITION"}</span>
                        <h3>{received ? "Invitation received" : "Invitation sent"}</h3>
                        <p>{received ? "From the team captain" : "To " + (item.recipientEmail || "registered participant")}</p>
                      </div>
                      <div className="fms-task2-invitation__status">
                        <StatusBadge status={statusLabel(item.status)}/>
                        <span className="fms-task2-invitation__email">Email: {item.emailDeliveryStatus || "not reported"}</span>
                      </div>
                    </div>
                    <div className="fms-task2-invitation__meta">
                      <span>Team reference <code>{String(item.teamId || "not supplied").slice(-8)}</code></span>
                      {item.createdAt && <span>Received / sent <PktTime value={item.createdAt}/></span>}
                      {item.expiresAt && <span>Expires <PktTime value={item.expiresAt}/></span>}
                    </div>
                    {!received && isSender && item.status === "pending" && (
                      <div className="fms-task2-invitation__actions">
                        <Button variant="outline" size="sm" loading={busyKey === "revoke:"+id} disabled={Boolean(busyKey)} onClick={() => setRevokeTarget(item)}>Revoke invitation</Button>
                      </div>
                    )}
                    {received && item.status === "pending" && (
                      <p className="fms-task2-invitation__hint">Accept or decline using the private action link sent by email. This list response does not include the raw token.</p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke this invitation?"
        confirmLabel="Revoke invitation"
        danger
        confirmDisabled={Boolean(busyKey)}
        confirmLoading={busyKey.startsWith("revoke:")}
        onClose={() => !busyKey && setRevokeTarget(null)}
        onConfirm={revoke}
      >
        <p>The recipient will no longer be able to accept this pending invitation. The server records the revocation and creates the participant notice.</p>
      </ConfirmDialog>
    </DashboardLayout>
  );
}
