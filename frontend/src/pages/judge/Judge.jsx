import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import DashboardLayout from "../../layouts/dashboard/DashboardLayout";
import Button from "../../components/ui/Button";
import { Skeleton, StateBanner, StatusBadge } from "../../components/ui/DataPrimitives";
import { getJudgeEvaluationQueue, saveJudgeEvaluationDraft, submitJudgeEvaluation } from "../../services/task3EvaluationApi";
import "./Judge.css";

const CRITERIA = [
  { key: "design", label: "Design", description: "Originality, clarity and quality of the proposed design." },
  { key: "execution", label: "Execution", description: "Technical implementation, completeness and delivery." },
  { key: "impact", label: "Impact", description: "Value, relevance and likely benefit of the work." }
];
function blankScores(entry) {
  const source = entry.draft?.scores || entry.submitted?.scores || {};
  return Object.fromEntries(CRITERIA.map(item => [item.key, source[item.key] ?? ""]));
}
function requestScores(value) {
  return Object.fromEntries(CRITERIA.filter(item => value[item.key] !== "" && value[item.key] !== null)
    .map(item => [item.key, Number(value[item.key])]));
}
function makeKey() {
  return globalThis.crypto?.randomUUID?.() || "judge-" + Date.now() + "-" + Math.random().toString(36).slice(2);
}

export default function JudgeWorkspace() {
  const { user, loading: authLoading } = useAuth();
  const [queue, setQueue] = useState([]);
  const [scores, setScores] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async (signal) => {
    setLoading(true); setError("");
    try {
      const response = await getJudgeEvaluationQueue({ signal });
      const data = response?.data ?? response;
      const next = Array.isArray(data) ? data : [];
      setQueue(next);
      setScores(previous => {
        const result = { ...previous };
        for (const group of next) for (const entry of group.entries || []) {
          if (!result[entry.entryId]) result[entry.entryId] = blankScores(entry);
        }
        return result;
      });
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message || "Assigned evaluations could not be loaded.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    if (authLoading || user?.role !== "judge") return;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [authLoading, user?.role, load]);

  function updateScore(entryId, criterion, value) {
    setScores(previous => ({ ...previous, [entryId]: { ...(previous[entryId] || {}), [criterion]: value } }));
  }
  function currentEntry(entryId) {
    for (const group of queue) {
      const entry = group.entries?.find(item => item.entryId === entryId);
      if (entry) return entry;
    }
    return null;
  }
  async function saveDraft(entry) {
    const current = currentEntry(entry.entryId);
    setBusy(entry.entryId); setError(""); setNotice("");
    try {
      await saveJudgeEvaluationDraft(entry.entryId, {
        scores: requestScores(scores[entry.entryId] || {}),
        expectedRevision: current?.draft?.revision ?? 0
      }, makeKey());
      setNotice("Draft saved. It is not visible to participants or the public.");
      await load();
    } catch (err) { setError(err.message || "Draft could not be saved."); }
    finally { setBusy(""); }
  }
  async function submit(entry) {
    const current = currentEntry(entry.entryId);
    const values = requestScores(scores[entry.entryId] || {});
    if (CRITERIA.some(item => !Number.isInteger(values[item.key]) || values[item.key] < 0 || values[item.key] > 100)) {
      setError("Enter a whole-number score from 0 to 100 for all three criteria."); return;
    }
    setBusy(entry.entryId); setError(""); setNotice("");
    try {
      await submitJudgeEvaluation(entry.entryId, {
        scores: values, expectedRevision: current?.draft?.revision ?? 0
      }, makeKey());
      setNotice("Evaluation submitted. This submitted version is immutable.");
      await load();
    } catch (err) { setError(err.message || "Evaluation could not be submitted."); }
    finally { setBusy(""); }
  }

  return <DashboardLayout>
    <div className="fms-judge-workspace">
      <header className="fms-workspace-heading">
        <span className="fms-mono">JUDGE / EVALUATION DESK</span>
        <h1>Assigned evaluations.</h1>
        <p>Score only finalized, qualified Competition entries assigned to your account. Submitted versions are immutable.</p>
      </header>
      {authLoading && <StateBanner type="loading">Checking your authenticated session.</StateBanner>}
      {!authLoading && user?.role !== "judge" && <StateBanner type="error" title="Judge access required">This workspace is restricted to authenticated judge accounts.</StateBanner>}
      {error && <StateBanner type="error" title="Evaluation request failed" onRetry={() => load()}>{error}</StateBanner>}
      {notice && <p className="fms-judge-notice" role="status">{notice}</p>}
      {loading && <div className="fms-judge-workspace__loading"><Skeleton height={150}/><Skeleton height={150}/></div>}
      {!loading && !error && user?.role === "judge" && queue.length === 0 && <StateBanner type="empty" title="No active evaluation assignments">Your account has no active Competition assignments with finalized, qualified teams.</StateBanner>}
      {!loading && queue.map(group => <section className="fms-judge-event" key={group.assignmentId}>
        <header className="fms-judge-event__header">
          <div><span className="fms-mono">{group.event.code} / COMPETITION</span><h2>{group.event.title}</h2></div>
          <StatusBadge status="Assigned"/>
        </header>
        {group.session?.startsAt && (
          <p className="fms-judge-event__session">
            {new Date(group.session.startsAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
            {group.session.endsAt ? "–" + new Date(group.session.endsAt).toLocaleTimeString("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit" }) : ""} PKT
            {group.session.venue?.name ? " · " + group.session.venue.name : ""}
          </p>
        )}
        {(group.entries || []).map(entry => {
          const values = scores[entry.entryId] || blankScores(entry);
          return <article className="fms-judge-entry" key={entry.entryId}>
            <div className="fms-judge-entry__heading">
              <div><span className="fms-mono">ENTRY / {entry.sequence ?? "—"}</span><strong>Team evaluation</strong></div>
              {entry.submitted ? <StatusBadge status={"Submitted v" + entry.submitted.version}/> : entry.draft ? <StatusBadge status="Draft saved"/> : <StatusBadge status="Not started"/>}
            </div>
            <div className="fms-judge-roster">
              {(entry.roster || []).map(member => <span key={member.participantId}>{member.name}{member.captain ? " · Captain" : ""}</span>)}
            </div>
            <div className="fms-judge-score-grid">
              {CRITERIA.map(criterion => <label key={criterion.key}>
                <span>{criterion.label}</span><small>{criterion.description}</small>
                <input aria-label={criterion.label + " score for entry " + (entry.sequence ?? entry.entryId)} type="number" min="0" max="100" step="1" inputMode="numeric"
                  value={values[criterion.key] ?? ""} onChange={event => updateScore(entry.entryId, criterion.key, event.target.value)}/>
              </label>)}
            </div>
            <div className="fms-judge-entry__actions">
              <Button variant="outline" size="sm" loading={busy === entry.entryId} disabled={Boolean(busy)} onClick={() => saveDraft(entry)}>Save draft</Button>
              <Button size="sm" loading={busy === entry.entryId} disabled={Boolean(busy)} onClick={() => submit(entry)}>Submit evaluation</Button>
            </div>
            {entry.submitted && <p className="fms-judge-entry__submitted">Latest submitted version: v{entry.submitted.version}. A new draft creates a separate version.</p>}
          </article>;
        })}
      </section>)}
    </div>
  </DashboardLayout>;
}
