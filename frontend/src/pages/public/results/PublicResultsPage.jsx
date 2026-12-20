import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import PublicLayout from "../../../layouts/public/PublicLayout";
import { getPublicCompetitionResults } from "../../../services/task3EvaluationApi";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest } from "../../../services/api";
import Button from "../../../components/ui/Button";
import { DataTable, Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import "./PublicResultsPage.css";

function score(value) { return value === null || value === undefined ? "—" : Number(value).toFixed(2); }

export default function PublicResultsPage() {
  const { eventCode } = useParams();
  const { user } = useAuth();
  const [appeal, setAppeal] = useState({ entryId: "", criterion: "design", challengeReason: "" });
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealError, setAppealError] = useState("");
  const [appealNotice, setAppealNotice] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    getPublicCompetitionResults(eventCode, { signal: controller.signal, version: version || undefined })
      .then(response => setData(response?.data ?? response))
      .catch(err => { if (err.name !== "AbortError") setError(err.message || "Published results could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [eventCode, version]);

  const ranked = (data?.results || []).filter(item => item.qualified && Number.isInteger(item.rank));

  async function submitAppeal(event) {
    event.preventDefault();
    if (!data?.event?.id || !appeal.entryId || appeal.challengeReason.trim().length < 5) {
      setAppealError("Choose your ranked team and give a challenge reason of at least 5 characters.");
      return;
    }
    setAppealBusy(true); setAppealError(""); setAppealNotice("");
    try {
      const result = await apiRequest(
        "/task3/events/" + encodeURIComponent(data.event.id) + "/entries/" + encodeURIComponent(appeal.entryId) + "/appeals",
        {
          method: "POST",
          body: { criterion: appeal.criterion, challengeReason: appeal.challengeReason.trim() },
          headers: { "Idempotency-Key": globalThis.crypto?.randomUUID?.() || "appeal-" + Date.now() }
        }
      );
      setAppealNotice(result?.message || "Appeal submitted for administrator review.");
      setAppeal({ entryId: "", criterion: "design", challengeReason: "" });
    } catch (err) {
      setAppealError(err.message || "The appeal could not be submitted.");
    } finally {
      setAppealBusy(false);
    }
  }

  const rows = (data?.results || []).map(item => ({
    id: item.entryId, rank: item.rank ?? "—",
    team: (item.roster || []).map(member => member.name + (member.captain ? " (Captain)" : "")).join(", "),
    design: score(item.displayedDesign), execution: score(item.displayedExecution),
    impact: score(item.displayedImpact), total: score(item.displayedTotal),
    status: item.qualified ? "Qualified" : item.exclusionReason || "Not qualified"
  }));

  return <PublicLayout>
    <main className="fms-public-results">
      <div className="fms-container">
        <header className="fms-public-results__heading">
          <span className="fms-mono">P27 / OFFICIAL RESULTS</span>
          <h1>{data?.event?.title || "Competition results."}</h1>
          {data?.event && <p>{data.event.code}{data.publication ? " · Published version " + data.publication.version : ""}</p>}
        </header>
        {loading && <Skeleton height={220}/>}
        {!loading && error && <StateBanner type="error" title="Published results unavailable">{error}<Button as={Link} to="/events" variant="outline" size="sm">Return to events</Button></StateBanner>}
        {!loading && data && <>
          <div className="fms-public-results__meta">
            <StatusBadge status="Official publication"/>
            {data.publication?.publishedAt && <span>Published {new Date(data.publication.publishedAt).toLocaleString("en-GB",{timeZone:"Asia/Karachi",dateStyle:"medium",timeStyle:"short"})} PKT</span>}
            {(data.availableVersions || []).length > 1 && (
              <label>Publication version
                <select value={version || data.publication?.version || ""} onChange={e => setVersion(e.target.value)}>
                  {data.availableVersions.map(item => (
                    <option key={item.version} value={item.version}>Version {item.version}{item.reason === "appeal_accepted" ? " (appeal correction)" : ""}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <DataTable columns={[
            {key:"rank",label:"Rank"},{key:"team",label:"Team"},{key:"design",label:"Design"},
            {key:"execution",label:"Execution"},{key:"impact",label:"Impact"},
            {key:"total",label:"Weighted total"},{key:"status",label:"Status"}
          ]} rows={rows} emptyLabel="No published team results."/>
          <p className="fms-public-results__note">Ranked results use the published scoring snapshot. Unqualified teams are shown with their exclusion reason and receive no rank.</p>
          {user?.role === "participant" && ranked.length > 0 && (
            <form className="fms-public-results__appeal" onSubmit={submitAppeal}>
              <h2>Appeal a criterion score</h2>
              <p>Only the recorded captain of a ranked team may appeal, once per criterion, within 24 hours of first publication. Written grounds are required.</p>
              {appealError && <StateBanner type="error" title="Appeal failed">{appealError}</StateBanner>}
              {appealNotice && <p role="status">{appealNotice}</p>}
              <label>Your ranked team
                <select value={appeal.entryId} onChange={e => setAppeal(old => ({ ...old, entryId: e.target.value }))} required>
                  <option value="">Choose team</option>
                  {ranked.map(item => (
                    <option key={item.entryId} value={item.entryId}>
                      Rank {item.rank} · {(item.roster || []).map(member => member.name).join(", ")}
                    </option>
                  ))}
                </select>
              </label>
              <label>Criterion
                <select value={appeal.criterion} onChange={e => setAppeal(old => ({ ...old, criterion: e.target.value }))}>
                  <option value="design">Design</option>
                  <option value="execution">Execution</option>
                  <option value="impact">Impact</option>
                </select>
              </label>
              <label>Challenge reason
                <textarea rows={3} minLength={5} maxLength={2000} value={appeal.challengeReason}
                  onChange={e => setAppeal(old => ({ ...old, challengeReason: e.target.value }))} required />
              </label>
              <div><Button type="submit" loading={appealBusy} disabled={appealBusy}>Submit appeal</Button></div>
            </form>
          )}
        </>}
        <Link to="/events" className="fms-public-results__back">← Event directory</Link>
      </div>
    </main>
  </PublicLayout>;
}
