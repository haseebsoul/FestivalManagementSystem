import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../services/api";
import EventCard from "../events/EventCard";
import Button from "../ui/Button";
import Icon from "../ui/Icon";
import Reveal from "../ui/Reveal";
import { SectionHeader, StateBanner, Skeleton } from "../ui/DataPrimitives";
import "./FeaturedEvents.css";

function unwrap(payload) { return payload?.data ?? payload; }
function isOfflineFailure(error) {
  return error?.name === "TypeError" || /failed to fetch|network|connection|disconnected|load failed/i.test(error?.message || "");
}

export default function FeaturedEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setOffline(false);
    try {
      const payload = unwrap(await apiRequest("/events?page=1&sort=default"));
      setEvents(Array.isArray(payload?.events) ? payload.events.slice(0, 6) : []);
    } catch (err) {
      setError(err.message || "Published events could not be loaded.");
      setOffline((typeof navigator !== "undefined" && !navigator.onLine) || isOfflineFailure(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <section id="events" className="fms-featured-events" aria-labelledby="fms-featured-title">
      <div className="fms-container">
        <div className="fms-featured-events__heading">
          <Reveal><SectionHeader eyebrow="03 / EVENTS" title="WHAT'S ON." description="Published events from the P27 directory. Details and registration windows come directly from the festival service."/></Reveal>
          <Button as={Link} to="/events" variant="outline" iconAfter="arrow-up-right">View all events</Button>
        </div>
        {loading && <div className="fms-featured-events__grid" aria-label="Loading published events" aria-busy="true">
          {Array.from({ length: 6 }, (_, index) => <div className="fms-event-skeleton" key={index}>
            <Skeleton height="auto" className="fms-event-skeleton__image"/>
            <Skeleton width="34%" height={10}/>
            <Skeleton width="75%" height={20}/>
            <Skeleton width="100%" height={44}/>
          </div>)}
        </div>}
        {!loading && error && <StateBanner type={offline ? "offline" : "error"} title={offline ? "The event service is offline" : "Events could not be loaded"} onRetry={load}>{error}</StateBanner>}
        {!loading && !error && !events.length && <StateBanner type="empty" title="No published events yet">
          Published events will appear here when organizers release them.
          <Button as={Link} to="/events" variant="outline" size="sm" iconAfter="arrow-up-right">Open event directory</Button>
        </StateBanner>}
        {!loading && !error && events.length > 0 && <div className="fms-featured-events__grid">
          {events.map((event, index) => <Reveal key={event.code || event.id} delay={index * 45}><EventCard event={event}/></Reveal>)}
        </div>}
        <div className="fms-featured-events__foot">
          <span className="fms-mono"><Icon name="calendar" size={14}/> REAL PUBLIC LIST / PAGE 01</span>
          <Link to="/events">Browse the full directory <span aria-hidden="true">↗</span></Link>
        </div>
      </div>
    </section>
  );
}
