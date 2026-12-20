import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import PublicLayout from "../../../layouts/public/PublicLayout";
import { getPublicCompetitionResults } from "../../../services/task3EvaluationApi";
import Button from "../../../components/ui/Button";
import { DataTable, Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import "./PublicResultsPage.css";

function score(value) { return value === null || value === undefined ? "—" : Number(value).toFixed(2); }

export default function PublicResultsPage() {
  const { eventCode } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    getPublicCompetitionResults(eventCode, { signal: controller.signal })
      .then(response => setData(response?.data ?? response))
      .catch(err => { if (err.name !== "AbortError") setError(err.message || "Published results could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [eventCode]);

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
          {data?.event && <p>{data.event.code} · Published version {data.publication.version}</p>}
        </header>
        {loading && <Skeleton height={220}/>}
        {!loading && error && <StateBanner type="error" title="Published results unavailable">{error}<Button as={Link} to="/events" variant="outline" size="sm">Return to events</Button></StateBanner>}
        {!loading && data && <>
          <div className="fms-public-results__meta">
            <StatusBadge status="Official publication"/>
            <span>Published {new Date(data.publication.publishedAt).toLocaleString("en-GB",{timeZone:"Asia/Karachi",dateStyle:"medium",timeStyle:"short"})} PKT</span>
          </div>
          <DataTable columns={[
            {key:"rank",label:"Rank"},{key:"team",label:"Team"},{key:"design",label:"Design"},
            {key:"execution",label:"Execution"},{key:"impact",label:"Impact"},
            {key:"total",label:"Weighted total"},{key:"status",label:"Status"}
          ]} rows={rows} emptyLabel="No published team results."/>
          <p className="fms-public-results__note">Ranked results use the published scoring snapshot. Unqualified teams are shown with their exclusion reason and receive no rank.</p>
        </>}
        <Link to="/events" className="fms-public-results__back">← Event directory</Link>
      </div>
    </main>
  </PublicLayout>;
}
