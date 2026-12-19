import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { ArrowLeft, UsersThree } from "@phosphor-icons/react";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import ConfirmDialog from "../../../components/ui/ConfirmDialog";
import { PktTime, Skeleton, StateBanner, StatusBadge, WarningCallout } from "../../../components/ui/DataPrimitives";
import { getOrganizerEventEntries, unwrapTask2, withdrawOrganizerEventEntry } from "../../../services/task2Api";
import { getId, isOfflineError, statusLabel } from "../../../utils/task2Ui";
import { useAuth } from "../../../context/AuthContext";
import "./OrganizerEventEntries.css";

function getStatusCode(error) {
  const status = Number(error?.status ?? error?.statusCode);
  return Number.isInteger(status) && status >= 100 && status <= 599 ? status : null;
}

function inspectionErrorTitle(status, offline) {
  if (offline) return "Organizer entry service is unreachable";
  if (status === 403 || status === 404) return "Event access denied or unavailable";
  return "Event entries could not be loaded";
}

function withdrawalErrorTitle(status, offline) {
  if (offline) return "Organizer entry service is unreachable";
  if (status === 403) return "You are not permitted to withdraw this entry";
  if (status === 404) return "The entry is no longer available";
  if (status === 409) return "The entry cannot be withdrawn in the current event state";
  if (status === 422) return "Check the withdrawal reason";
  return "Withdrawal could not be completed";
}

export default function OrganizerEventEntries() {
  const { code = "" } = useParams();
  const { user } = useAuth();
  const isOrganizer = user?.role === "organizer";

  const [inspection, setInspection] = useState(null);
  const [loading, setLoading] = useState(isOrganizer);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState(null);
  const [offline, setOffline] = useState(false);

  const [actionError, setActionError] = useState("");
  const [actionErrorStatus, setActionErrorStatus] = useState(null);
  const [actionOffline, setActionOffline] = useState(false);

  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [withdrawResult, setWithdrawResult] = useState(null);

  const loadInspection = useCallback(async () => {
    if (!isOrganizer) return;

    setLoading(true);
    setError("");
    setErrorStatus(null);
    setOffline(false);
    setInspection(null);

    try {
      const response = await getOrganizerEventEntries(code);
      setInspection(unwrapTask2(response) || null);
    } catch (requestError) {
      setInspection(null);
      setError(requestError.message || "Event entries could not be inspected.");
      setErrorStatus(getStatusCode(requestError));
      setOffline(isOfflineError(requestError));
    } finally {
      setLoading(false);
    }
  }, [code, isOrganizer]);

  useEffect(() => {
    if (isOrganizer) loadInspection();
  }, [isOrganizer, loadInspection]);

  async function confirmWithdraw() {
    if (!withdrawTarget || busy || reason.trim().length < 10) return;

    setBusy(true);
    setWithdrawResult(null);
    setActionError("");
    setActionErrorStatus(null);
    setActionOffline(false);

    try {
      const response = await withdrawOrganizerEventEntry(
        code,
        getId(withdrawTarget),
        reason.trim()
      );

      const data = unwrapTask2(response);

      window.dispatchEvent(new Event("task2:notifications-updated"));
      setWithdrawResult(data || null);
      setWithdrawTarget(null);
      setReason("");
      setActionError("");
      setActionErrorStatus(null);
      setActionOffline(false);

      await loadInspection();
      toast.success("Organizer withdrawal completed.");
    } catch (requestError) {
      // Action failures must not replace the loaded inspection or hide its entries.
      setActionError(
        requestError.message || "The entry could not be withdrawn."
      );
      setActionErrorStatus(getStatusCode(requestError));
      setActionOffline(isOfflineError(requestError));
    } finally {
      setBusy(false);
    }
  }

  if (!isOrganizer) {
    return (
      <DashboardLayout>
        <div className="fms-task2-page fms-task2-organizer">
          <StateBanner type="error" title="403 — Organizer access required">
            This workspace is reserved for organizer accounts. No event data was requested or displayed.
            <Button as={Link} to="/participant/dashboard" variant="outline" size="sm">
              Return to participant workspace
            </Button>
          </StateBanner>
        </div>
      </DashboardLayout>
    );
  }

  const event = inspection?.event || {};
  const confirmed = Array.isArray(inspection?.confirmedEntries)
    ? inspection.confirmedEntries
    : [];
  const waiting = Array.isArray(inspection?.waitingClaims)
    ? inspection.waitingClaims
    : [];
  const legacy = Array.isArray(inspection?.legacyRegistrations)
    ? inspection.legacyRegistrations
    : [];

  function renderRoster(entry) {
    const roster = Array.isArray(entry?.originalRoster)
      ? entry.originalRoster
      : [];

    return roster.length
      ? roster.map(member => member.name || "Participant").join(", ")
      : "Roster not supplied";
  }

  function canWithdraw(entry) {
    return event.state === "Open" &&
      (entry?.status === "confirmed" || entry?.status === "waiting");
  }

  function openWithdrawDialog(entry) {
    setActionError("");
    setActionErrorStatus(null);
    setActionOffline(false);
    setWithdrawTarget(entry);
    setReason("");
  }

  const actionErrorTitle = withdrawalErrorTitle(actionErrorStatus, actionOffline);

  return (
    <DashboardLayout>
      <div className="fms-task2-page fms-task2-organizer">
        <header className="fms-task2-heading">
          <span className="fms-mono">ORGANIZER / ENTRY INSPECTION</span>
          <h1>Event entries.</h1>
          <p>
            Owner-scoped inspection of confirmed entries, ordered waiting claims,
            team rosters and allowance blockers.
          </p>
          <Link className="fms-task2-back-link" to="/organizer/events">
            <ArrowLeft size={16} weight="duotone"/> Back to your events
          </Link>
        </header>

        {withdrawResult && (
          <div className="fms-task2-withdraw-result" role="status">
            <strong>
              {withdrawResult.unchanged
                ? "Entry was already inactive."
                : "Organizer withdrawal recorded."}
            </strong>
            <span>
              Promotion result returned by API: {withdrawResult.promotedEntries ?? "not supplied"} waiting entries promoted.
            </span>
            <small>
              The endpoint does not return a separate participant-notice-created flag; the UI does not infer one.
            </small>
          </div>
        )}

        {actionError && !withdrawTarget && (
          <StateBanner
            type={actionOffline ? "offline" : "error"}
            title={actionErrorTitle}
          >
            {actionError}
          </StateBanner>
        )}

        {loading && (
          <div
            className="fms-task2-skeletons"
            aria-label="Loading event entry inspection"
          >
            <Skeleton height={24} width="35%"/>
            <Skeleton height={100}/>
            <Skeleton height={150}/>
          </div>
        )}

        {!loading && error && (
          <StateBanner
            type={offline ? "offline" : "error"}
            title={inspectionErrorTitle(errorStatus, offline)}
            onRetry={loadInspection}
          >
            {error}
          </StateBanner>
        )}

        {!loading && !error && inspection && (
          <>
            <section className="fms-task2-organizer-event">
              <div className="fms-task2-organizer-event__heading">
                <div>
                  <span className="fms-mono">{event.code || code}</span>
                  <h2>{event.title || "Event title not supplied"}</h2>
                  <p>{event.format || "Format unavailable"}</p>
                </div>
                <StatusBadge status={event.state || "Status unavailable"}/>
              </div>

              <div className="fms-task2-organizer-stats" aria-label="Event capacity figures">
                <div>
                  <span>Capacity</span>
                  <strong className="fms-mono">{inspection.capacity ?? "—"}</strong>
                </div>
                <div>
                  <span>Occupied</span>
                  <strong className="fms-mono">{inspection.occupied ?? "—"}</strong>
                </div>
                <div>
                  <span>Vacancies</span>
                  <strong className="fms-mono">{inspection.vacancies ?? "—"}</strong>
                </div>
                <div>
                  <span>Queue size</span>
                  <strong className="fms-mono">{inspection.queueSize ?? "—"}</strong>
                </div>
              </div>
            </section>

            <section className="fms-task2-section" aria-labelledby="fms-task2-organizer-confirmed">
              <div className="fms-task2-section-head">
                <div>
                  <span className="fms-mono">CONFIRMED</span>
                  <h2 id="fms-task2-organizer-confirmed">Confirmed entries</h2>
                </div>
                <StatusBadge status={String(confirmed.length) + " entries"}/>
              </div>

              {confirmed.length === 0 ? (
                <StateBanner type="empty" title="No confirmed Task 2 entries">
                  The organizer API returned no confirmed Task 2 entry records for this event.
                </StateBanner>
              ) : (
                <div className="fms-task2-inspection-list">
                  {confirmed.map(entry => (
                    <article className="fms-task2-inspection-row" key={getId(entry)}>
                      <div className="fms-task2-inspection-row__head">
                        <div>
                          <span className="fms-mono">ENTRY {getId(entry).slice(-8)}</span>
                          <h3>
                            {entry.format === "Competition"
                              ? "Competition team"
                              : "Workshop participant"}
                          </h3>
                        </div>
                        <StatusBadge status={statusLabel(entry.status)}/>
                      </div>

                      <p className="fms-task2-inspection-row__roster">
                        <UsersThree size={16} weight="duotone"/>
                        {renderRoster(entry)}
                      </p>

                      <div className="fms-task2-inspection-row__meta">
                        <span>
                          Captain: {entry.originalCaptainSnapshot?.name || "Not supplied"}
                        </span>
                        {entry.submittedAt && (
                          <span>Submitted <PktTime value={entry.submittedAt}/></span>
                        )}
                        {entry.confirmedAt && (
                          <span>Confirmed <PktTime value={entry.confirmedAt}/></span>
                        )}
                      </div>

                      {canWithdraw(entry) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openWithdrawDialog(entry)}
                        >
                          Withdraw entry
                        </Button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="fms-task2-section" aria-labelledby="fms-task2-organizer-queue">
              <div className="fms-task2-section-head">
                <div>
                  <span className="fms-mono">WAITING CLAIMS</span>
                  <h2 id="fms-task2-organizer-queue">Ordered queue</h2>
                </div>
                <StatusBadge status={String(waiting.length) + " claims"}/>
              </div>

              {waiting.length === 0 ? (
                <StateBanner type="empty" title="No waiting claims">
                  No active waiting claims were returned by the event inspection endpoint.
                </StateBanner>
              ) : (
                <div className="fms-task2-inspection-list fms-task2-inspection-list--queue">
                  {waiting.map(({ entry, blockingMembers = [] }) => (
                    <article className="fms-task2-inspection-row" key={getId(entry)}>
                      <div className="fms-task2-inspection-row__head">
                        <div>
                          <span className="fms-mono">
                            ENTRY {getId(entry).slice(-8)} · SEQUENCE {entry.sequence ?? "—"}
                          </span>
                          <h3>
                            {entry.format === "Competition"
                              ? "Competition team claim"
                              : "Workshop claim"}
                          </h3>
                        </div>
                        <StatusBadge status="Waiting list"/>
                      </div>

                      <p className="fms-task2-inspection-row__roster">
                        <UsersThree size={16} weight="duotone"/>
                        {renderRoster(entry)}
                      </p>

                      <div className="fms-task2-inspection-row__meta">
                        <span>Division snapshot: {entry.submissionDivision || "—"}</span>
                        {entry.submittedAt && (
                          <span>Submitted <PktTime value={entry.submittedAt}/></span>
                        )}
                      </div>

                      {blockingMembers.length > 0 ? (
                        <WarningCallout title="Allowance blockers">
                          {blockingMembers.map(member =>
                            member.name + " (" + member.confirmedCount + " / " +
                            member.limit + " confirmed)"
                          ).join("; ")}
                        </WarningCallout>
                      ) : (
                        <p className="fms-task2-organizer-eligible">
                          No allowance blockers were reported for this claim.
                        </p>
                      )}

                      {canWithdraw(entry) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openWithdrawDialog(entry)}
                        >
                          Withdraw waiting claim
                        </Button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {legacy.length > 0 && (
              <section className="fms-task2-section" aria-labelledby="fms-task2-organizer-legacy">
                <div className="fms-task2-section-head">
                  <div>
                    <span className="fms-mono">READ-ONLY LEGACY</span>
                    <h2 id="fms-task2-organizer-legacy">Task 1 registrations</h2>
                  </div>
                </div>

                <div className="fms-task2-legacy-list">
                  {legacy.map(item => (
                    <div key={getId(item)}>
                      <span>{item.participant?.name || "Participant"}</span>
                      <small>{item.participant?.email || "Email unavailable"}</small>
                      {item.registeredAt && <PktTime value={item.registeredAt}/>}
                    </div>
                  ))}
                </div>

                <p className="fms-task2-legacy-note">
                  Legacy Task 1 records count toward occupancy. Their missing team rosters are not inferred or edited.
                </p>
              </section>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        title="Withdraw this participant entry?"
        confirmLabel="Confirm final withdrawal"
        danger
        confirmDisabled={busy || reason.trim().length < 10}
        confirmLoading={busy}
        onClose={() => !busy && setWithdrawTarget(null)}
        onConfirm={confirmWithdraw}
      >
        <p>
          This is a final organizer action. The supplied reason is retained and
          included in participant notices. Eligible waiting claims may be
          promoted after settlement.
        </p>

        {actionError && (
          <StateBanner
            type={actionOffline ? "offline" : "error"}
            title={actionErrorTitle}
          >
            {actionError}
          </StateBanner>
        )}

        <label className="fms-task2-dialog-label" htmlFor="fms-task2-owner-reason">
          Withdrawal reason (minimum 10 characters)
        </label>

        <textarea
          id="fms-task2-owner-reason"
          value={reason}
          onChange={event => setReason(event.target.value)}
          minLength={10}
          maxLength={1000}
          required
          placeholder="Explain why the event owner is withdrawing this entry."
        />

        {reason.trim().length > 0 && reason.trim().length < 10 && (
          <small className="fms-task2-reason-error">
            Enter at least 10 characters.
          </small>
        )}
      </ConfirmDialog>
    </DashboardLayout>
  );
}