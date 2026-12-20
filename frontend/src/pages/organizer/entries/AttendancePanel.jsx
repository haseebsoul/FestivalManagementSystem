import { useCallback, useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import { Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import { getId } from "../../../utils/task2Ui";
import "./AttendancePanel.css";

function makeKey() {
  return globalThis.crypto?.randomUUID?.() || "attendance-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}

/**
 * Task 3 attendance for one owned event: open (locks rosters), mark every
 * roster member present/absent, then finalize. Only settled entries can be
 * marked present; Competition qualification needs the captain plus 75%.
 */
export default function AttendancePanel({ eventId, confirmedEntries = [] }) {
  const [records, setRecords] = useState({});
  const [opened, setOpened] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");

  const loadRecords = useCallback(async () => {
    if (!confirmedEntries.length) return;
    setLoading(true); setLoadError("");
    const next = {};
    let anyOpened = false;
    let failure = "";
    await Promise.all(confirmedEntries.map(async (entry) => {
      const entryId = getId(entry);
      try {
        const data = unwrap(await apiRequest("/task3/attendance/entries/" + encodeURIComponent(entryId)));
        if (data) { next[entryId] = data; anyOpened = true; }
      } catch (err) {
        // 404 simply means attendance has not been opened for this entry yet;
        // anything else is a real failure and must not look like "not opened".
        if (err.status !== 404) failure = err.message || "Attendance records could not be loaded.";
      }
    }));
    setRecords(next);
    setOpened(anyOpened);
    setLoadError(failure);
    setLoading(false);
  }, [confirmedEntries]);

  useEffect(() => { loadRecords(); }, [loadRecords]);

  async function run(key, path, body, successMessage) {
    setBusy(key); setError(""); setNotice("");
    try {
      const result = await apiRequest(path, {
        method: path.includes("/marks") ? "PATCH" : "POST",
        body: body || {},
        headers: { "Idempotency-Key": makeKey() }
      });
      setNotice(result?.message || successMessage);
      await loadRecords();
    } catch (err) {
      setError(err.message || "The attendance operation failed.");
    } finally {
      setBusy("");
    }
  }

  if (!eventId) return null;

  return (
    <section className="fms-attendance-panel" aria-labelledby="fms-attendance-title">
      <div className="fms-attendance-panel__head">
        <div>
          <span className="fms-mono">TASK 3 / ATTENDANCE</span>
          <h2 id="fms-attendance-title">Attendance &amp; qualification</h2>
          <p className="fms-attendance-panel__muted">
            Attendance opens after registration closes for a scheduled event and locks each submitted roster.
            Only settled (paid) entries can be marked present. Competition teams qualify with the captain
            present plus at least 75% of the roster.
          </p>
        </div>
        {(!opened || confirmedEntries.some(entry => !records[getId(entry)])) && (
          <Button size="sm" disabled={Boolean(busy) || confirmedEntries.length === 0} loading={busy === "open"}
            onClick={() => run("open", "/task3/attendance/events/" + encodeURIComponent(eventId) + "/open", {}, "Attendance opened and rosters locked.")}>
            {opened ? "Create missing records" : "Open attendance"}
          </Button>
        )}
      </div>
      {error && <StateBanner type="error" title="Attendance operation failed">{error}</StateBanner>}
      {loadError && <StateBanner type="error" title="Attendance records could not be loaded" onRetry={loadRecords}>{loadError}</StateBanner>}
      {notice && <p role="status" className="fms-attendance-panel__muted">{notice}</p>}
      {loading && <Skeleton width="100%" height={90} />}
      {!loading && confirmedEntries.length === 0 && (
        <StateBanner type="empty" title="No confirmed entries">Attendance can open once confirmed entries exist.</StateBanner>
      )}
      {!loading && opened && confirmedEntries.map((entry) => {
        const entryId = getId(entry);
        const record = records[entryId];
        if (!record) {
          return (
            <article key={entryId} className="fms-attendance-entry">
              <strong>Entry {entryId.slice(-8)}</strong>
              <span className="fms-attendance-panel__muted">No attendance record yet — use “Create missing records” above to create it.</span>
            </article>
          );
        }
        const marks = new Map((record.attendanceMarks || []).map(mark => [String(mark.participantId), mark.status]));
        const finalized = record.status === "finalized";
        return (
          <article key={entryId} className="fms-attendance-entry">
            <div className="fms-attendance-entry__head">
              <strong>
                {entry.format === "Competition" ? "Competition team" : "Workshop participant"} · Entry {entryId.slice(-8)}
              </strong>
              <StatusBadge status={finalized
                ? (record.format === "Competition" ? (record.qualified ? "Qualified" : "Not qualified") : "Finalized")
                : "Attendance open"} />
            </div>
            <span className="fms-attendance-panel__muted">
              {record.sessionSnapshot?.venueName} · {record.presentCount ?? 0} present
              {record.format === "Competition" && record.requiredPresentCount ? " · " + record.requiredPresentCount + " required" : ""}
              {record.qualificationReason ? " · " + record.qualificationReason : ""}
            </span>
            {(record.rosterSnapshot || []).map((member) => {
              const participantId = String(member.participantId);
              const status = marks.get(participantId) || "unmarked";
              return (
                <div key={participantId} className="fms-attendance-member">
                  <span>{member.name}{member.captain ? " · Captain" : ""} <span className="fms-attendance-panel__muted">({status})</span></span>
                  {!finalized && (
                    <span className="fms-attendance-member__actions">
                      <Button size="sm" variant={status === "present" ? "primary" : "outline"} disabled={Boolean(busy)}
                        aria-label={"Mark " + member.name + " present"} loading={busy === entryId + participantId + "present"}
                        onClick={() => run(entryId + participantId + "present", "/task3/attendance/entries/" + encodeURIComponent(entryId) + "/marks",
                          { participantId, status: "present", expectedVersion: record.version }, "Attendance updated.")}>
                        Present
                      </Button>
                      <Button size="sm" variant={status === "absent" ? "primary" : "outline"} disabled={Boolean(busy)}
                        aria-label={"Mark " + member.name + " absent"} loading={busy === entryId + participantId + "absent"}
                        onClick={() => run(entryId + participantId + "absent", "/task3/attendance/entries/" + encodeURIComponent(entryId) + "/marks",
                          { participantId, status: "absent", expectedVersion: record.version }, "Attendance updated.")}>
                        Absent
                      </Button>
                    </span>
                  )}
                </div>
              );
            })}
            {!finalized && (
              <div>
                <Button size="sm" disabled={Boolean(busy)} loading={busy === "finalize-" + entryId}
                  onClick={() => run("finalize-" + entryId, "/task3/attendance/entries/" + encodeURIComponent(entryId) + "/finalize",
                    { expectedVersion: record.version }, "Attendance finalized.")}>
                  Finalize attendance
                </Button>
              </div>
            )}
          </article>
        );
      })}
      {!loading && !opened && !loadError && confirmedEntries.length > 0 && (
        <p className="fms-attendance-panel__muted">Attendance has not been opened for this event yet.</p>
      )}
    </section>
  );
}
