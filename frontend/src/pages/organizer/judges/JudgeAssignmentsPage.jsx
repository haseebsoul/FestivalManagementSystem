import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import { Skeleton, StateBanner } from "../../../components/ui/DataPrimitives";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import "./JudgeAssignmentsPage.css";

function makeKey() {
  return globalThis.crypto?.randomUUID?.() || "judges-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}

export default function JudgeAssignmentsPage() {
  const [events, setEvents] = useState([]);
  const [judges, setJudges] = useState([]);
  const [eventId, setEventId] = useState("");
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [locked, setLocked] = useState(false);

  const load = useCallback(async (signal) => {
    setLoading(true); setError("");
    try {
      const [programResult, ownResult, judgesResult] = await Promise.all([
        apiRequest("/task3/scheduling/program", { signal }),
        apiRequest("/organizer/events", { signal }),
        apiRequest("/task3/judges/available", { signal })
      ]);
      const program = unwrap(programResult);
      const own = unwrap(ownResult);
      const ownIds = new Set((Array.isArray(own?.events) ? own.events : Array.isArray(own) ? own : [])
        .map(item => String(item.id || item._id)));
      const scheduled = (program?.days || [])
        .flatMap(day => (day.sessions || []).map(item => ({ ...item, id: item.eventId })))
        .filter(item => item.format === "Competition" && ownIds.has(String(item.id)));
      setEvents(scheduled);
      const judgeData = unwrap(judgesResult);
      setJudges(Array.isArray(judgeData?.judges) ? judgeData.judges : []);
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message || "Judge assignment data could not be loaded.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const selectedEvent = useMemo(
    () => events.find(item => String(item.id) === eventId) || null,
    [events, eventId]
  );

  async function selectEvent(nextEventId) {
    setEventId(nextEventId); setSelected([]); setLocked(false); setNotice("");
    if (!nextEventId) return;
    try {
      const result = unwrap(await apiRequest("/task3/judges/events/" + encodeURIComponent(nextEventId) + "/assignments"));
      setSelected((result?.assignments || []).map(item => item.judgeId));
      setLocked(Boolean(result?.locked));
    } catch (err) {
      setError(err.message || "Current judge assignments could not be loaded.");
    }
  }

  async function assign() {
    if (!eventId || selected.length !== 3) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await apiRequest("/task3/judges/organizer/events/" + encodeURIComponent(eventId) + "/assignments", {
        method: "POST",
        body: { judgeIds: selected },
        headers: { "Idempotency-Key": makeKey() }
      });
      setNotice("Three judges assigned to " + (selectedEvent?.code || "the Competition") + ".");
      setSelected([]);
    } catch (err) {
      setError(err.message || "Judge assignment failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardLayout>
      <div className="fms-organizer-judges">
        <header className="fms-workspace-heading">
          <span className="fms-mono">ORGANIZER / JUDGE ASSIGNMENTS</span>
          <h1>Assign three judges.</h1>
          <p>Choose exactly three distinct judges for your own scheduled Competition. Assignments lock once attendance opens or the first evaluation is submitted, and overlapping judge sessions are rejected.</p>
        </header>
        {error && <StateBanner type="error" title="Judge assignment failed" onRetry={() => load()}>{error}</StateBanner>}
        {notice && <p role="status">{notice}</p>}
        {loading && <Skeleton width="100%" height={180} />}
        {!loading && events.length === 0 && (
          <StateBanner type="empty" title="No scheduled Competitions">Schedule one of your published Competitions in the program before assigning judges.</StateBanner>
        )}
        {!loading && events.length > 0 && (
          <section className="fms-organizer-judges__panel">
            <label>Scheduled Competition
              <select value={eventId} onChange={e => selectEvent(e.target.value)} required>
                <option value="">Choose a scheduled Competition</option>
                {events.map(item => (
                  <option key={item.id} value={item.id}>{item.code} · {item.title} · {item.venue?.name || "venue"}</option>
                ))}
              </select>
            </label>
            {locked && <StateBanner type="empty" title="Assignments locked">Judge assignments are locked because evaluation submission has begun.</StateBanner>}
            {judges.length === 0
              ? <StateBanner type="empty" title="No judge accounts">Ask the administrator to create at least three judge accounts.</StateBanner>
              : (
                <div className="fms-organizer-judges__grid">
                  {judges.map(judge => {
                    const checked = selected.includes(judge.id);
                    return (
                      <label key={judge.id} className="fms-organizer-judges__check">
                        <input type="checkbox" checked={checked} disabled={locked}
                          onChange={e => {
                            if (e.target.checked && selected.length >= 3) {
                              setError("Exactly three judges can be assigned. Uncheck one first.");
                              return;
                            }
                            setError("");
                            setSelected(old => e.target.checked ? [...old, judge.id] : old.filter(id => id !== judge.id));
                          }} />
                        {judge.name} · {judge.email}
                      </label>
                    );
                  })}
                </div>
              )}
            <div>
              <Button disabled={!eventId || selected.length !== 3 || busy || locked} loading={busy} onClick={assign}>
                Assign {selected.length}/3 judges
              </Button>
            </div>
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
