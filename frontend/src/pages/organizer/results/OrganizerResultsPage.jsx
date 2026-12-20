import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../../services/api";
import { getOrganizerPublicationPreview, publishOrganizerResults } from "../../../services/task3EvaluationApi";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import Button from "../../../components/ui/Button";
import { DataTable, Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import "./OrganizerResultsPage.css";

function makeKey() { return globalThis.crypto?.randomUUID?.() || "publish-" + Date.now() + "-" + Math.random().toString(36).slice(2); }
function score(value) { return value === null || value === undefined ? "—" : Number(value).toFixed(2); }

export default function OrganizerResultsPage() {
  const [events, setEvents] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadEvents = useCallback(async (signal) => {
    setLoading(true); setError("");
    try {
      const response = await apiRequest("/organizer/events", { signal });
      const data = response?.data ?? response;
      const list = (Array.isArray(data?.events) ? data.events : Array.isArray(data) ? data : [])
        .filter(event => event.format === "Competition" && event.publicationStatus === "Published" && !event.cancelledAt && event.status !== "Cancelled");
      setEvents(list);
      setSelectedId(current => list.some(item => String(item.id || item._id) === current) ? current : String(list[0]?.id || list[0]?._id || ""));
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message || "Your Competition events could not be loaded.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadEvents(controller.signal);
    return () => controller.abort();
  }, [loadEvents]);

  const selected = useMemo(() => events.find(event => String(event.id || event._id) === selectedId) || null, [events, selectedId]);
  const loadPreview = useCallback(async (signal) => {
    if (!selectedId) { setPreview(null); return; }
    setPreview(null); setPreviewLoading(true); setError("");
    try {
      const response = await getOrganizerPublicationPreview(selectedId, { signal });
      setPreview(response?.data ?? response);
    } catch (err) {
      if (err.name !== "AbortError") { setPreview(null); setError(err.message || "Publication readiness could not be loaded."); }
    } finally { if (!signal?.aborted) setPreviewLoading(false); }
  }, [selectedId]);

  useEffect(() => {
    const controller = new AbortController();
    loadPreview(controller.signal);
    return () => controller.abort();
  }, [loadPreview]);

  async function publish() {
    if (!selectedId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await publishOrganizerResults(selectedId, makeKey());
      setNotice("Results published. Ranked team members have been notified.");
      await loadPreview();
    } catch (err) { setError(err.message || "Results could not be published."); }
    finally { setBusy(false); }
  }

  const rows = (preview?.results || []).map(item => ({
    id: item.entryId,
    rank: item.rank ?? "—",
    team: (item.roster || []).map(member => member.name + (member.captain ? " (Captain)" : "")).join(", "),
    design: score(item.displayedDesign),
    execution: score(item.displayedExecution),
    impact: score(item.displayedImpact),
    total: score(item.displayedTotal),
    status: item.qualified ? "Qualified" : item.exclusionReason || "Not qualified"
  }));

  return <DashboardLayout>
    <div className="fms-organizer-results">
      <header className="fms-workspace-heading">
        <span className="fms-mono">ORGANIZER / COMPETITION RESULTS</span>
        <h1>Review and publish results.</h1>
        <p>Only the event's owning organizer can publish. Unpublished evaluations remain private to their author judge; scores are visible only after publication.</p>
      </header>
      {error && <StateBanner type="error" title="Results request failed" onRetry={() => { loadEvents(); loadPreview(); }}>{error}</StateBanner>}
      {notice && <p role="status" className="fms-organizer-results__notice">{notice}</p>}
      {loading && <Skeleton height={90}/>}
      {!loading && events.length === 0 && <StateBanner type="empty" icon="trophy" title="No published Competitions">Publish a Competition event before reviewing its results.<div><Button as={Link} to="/organizer/events" variant="outline" size="sm">Go to Manage Events</Button></div></StateBanner>}
      {!loading && events.length > 0 && <>
        <label className="fms-organizer-results__selector">Competition
          <select value={selectedId} onChange={event => setSelectedId(event.target.value)}>
            {events.map(item => <option key={item.id || item._id} value={item.id || item._id}>{item.code} · {item.title}</option>)}
          </select>
        </label>
        {previewLoading && <Skeleton height={160}/>}
        {!previewLoading && preview && <section className="fms-organizer-results__panel">
          <div className="fms-organizer-results__heading">
            <div><span className="fms-mono">{preview.event?.code || selected?.code}</span><h2>{preview.event?.title || selected?.title}</h2></div>
            <StatusBadge status={preview.latestPublication ? "Published v" + preview.latestPublication.version : preview.ready ? "Ready to publish" : "Awaiting evaluations"}/>
          </div>
          {!preview.ready && <StateBanner type="pending-backend" title="Publication requirements are incomplete">{preview.message || "Complete attendance and judge evaluations first."}</StateBanner>}
          {preview.ready && !preview.latestPublication && <StateBanner type="empty" title="Ready to publish">
            {preview.qualifiedCount ?? 0} qualified team(s) and {preview.excludedCount ?? 0} excluded team(s). Unpublished scores stay private to each judge until you publish.
          </StateBanner>}
          {preview.ready && preview.latestPublication && <DataTable
            columns={[
              {key:"rank",label:"Rank"},{key:"team",label:"Team"},{key:"design",label:"Design"},
              {key:"execution",label:"Execution"},{key:"impact",label:"Impact"},
              {key:"total",label:"Weighted total"},{key:"status",label:"Status"}
            ]}
            rows={rows}
            emptyLabel="No finalized attendance records are available."
          />}
          <div className="fms-organizer-results__actions">
            {preview.latestPublication
              ? <Link to={"/results/" + encodeURIComponent(selected?.code || preview.event?.code)}>Open public results</Link>
              : <Button loading={busy} disabled={!preview.ready || busy} onClick={publish}>Publish results</Button>}
          </div>
        </section>}
      </>}
    </div>
  </DashboardLayout>;
}
