import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import PublicLayout from "../../../layouts/public/PublicLayout";
import Button from "../../../components/ui/Button";
import { Skeleton, StateBanner, StatusBadge } from "../../../components/ui/DataPrimitives";
import { apiRequest } from "../../../services/api";
import { unwrap } from "../../../utils/publicPageUtils";
import "./PublicProgramPage.css";

function pktTime(value) {
  return new Date(value).toLocaleTimeString("en-GB", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit" });
}

export default function PublicProgramPage() {
  const [program, setProgram] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal) => {
    setLoading(true); setError("");
    try {
      setProgram(unwrap(await apiRequest("/task3/scheduling/program", { signal })));
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message || "The festival program could not be loaded.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <PublicLayout>
      <main className="fms-public-program">
        <div className="fms-container" style={{ display: "grid", gap: 28 }}>
          <header>
            <span className="fms-mono">P27 / FESTIVAL PROGRAM</span>
            <h1>{program?.festival?.title || "Three-day festival program."}</h1>
            <p className="fms-public-program__muted">
              Published sessions run 09:00–18:00 PKT across the three festival days.
              Events without a session yet are listed as unscheduled.
            </p>
          </header>
          {loading && <Skeleton height={220} />}
          {!loading && error && (
            <StateBanner type="error" title="Program unavailable" onRetry={() => load()}>{error}</StateBanner>
          )}
          {!loading && !error && !program && (
            <StateBanner type="empty" title="No program data">The festival program is not available yet.</StateBanner>
          )}
          {!loading && program && (
            <>
              {(program.days || []).map(day => (
                <section key={day.day} className="fms-public-program__day" aria-label={"Day " + day.day}>
                  <h2>Day {day.day} · {day.date}</h2>
                  {(day.sessions || []).length === 0 && <p className="fms-public-program__muted">No sessions allocated for this day yet.</p>}
                  {(day.sessions || []).map(session => (
                    <article key={session.id} className="fms-public-program__session">
                      {session.imageUrl && <img className="fms-public-program__thumb" src={session.imageUrl} alt={session.title + " poster"} width="1280" height="800" loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }} />}
                      <div className="fms-public-program__session-main">
                        <span className="fms-mono">{session.code} / {session.format}</span>
                        <h3 style={{ margin: "4px 0" }}>{session.title}</h3>
                        <span className="fms-public-program__muted">
                          {pktTime(session.startsAt)}–{pktTime(session.endsAt)} PKT
                          {session.venue ? " · " + session.venue.name + (session.venue.location ? ", " + session.venue.location : "") : ""}
                        </span>
                      </div>
                      <span className="fms-public-program__links">
                        <Button as={Link} to={"/events/" + encodeURIComponent(session.code)} variant="outline" size="sm">Event details</Button>
                        {session.format === "Competition" && (
                          <Button as={Link} to={"/results/" + encodeURIComponent(session.code)} variant="outline" size="sm">Results</Button>
                        )}
                      </span>
                    </article>
                  ))}
                </section>
              ))}
              {(program.unscheduled || []).length > 0 && (
                <section className="fms-public-program__day" aria-label="Unscheduled events">
                  <h2>Unscheduled published events</h2>
                  {program.unscheduled.map(event => (
                    <article key={event.id} className="fms-public-program__session">
                      {event.imageUrl && <img className="fms-public-program__thumb" src={event.imageUrl} alt={event.title + " poster"} width="1280" height="800" loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }} />}
                      <div className="fms-public-program__session-main">
                        <span className="fms-mono">{event.code} / {event.format}</span>
                        <h3 style={{ margin: "4px 0" }}>{event.title}</h3>
                      </div>
                      <StatusBadge status="Unscheduled" />
                    </article>
                  ))}
                </section>
              )}
              {(program.cancellations || []).length > 0 && (
                <section className="fms-public-program__day" aria-label="Cancelled events">
                  <h2>Cancelled events</h2>
                  {program.cancellations.map(event => (
                    <article key={event.eventId} className="fms-public-program__session">
                      <div>
                        <span className="fms-mono">{event.code}</span>
                        <h3 style={{ margin: "4px 0" }}>{event.title}</h3>
                        {event.reason && <span className="fms-public-program__muted">{event.reason}</span>}
                      </div>
                      <StatusBadge status="Cancelled" />
                    </article>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </PublicLayout>
  );
}
