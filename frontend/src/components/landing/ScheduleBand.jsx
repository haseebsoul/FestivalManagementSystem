import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../../services/api";
import Icon from "../ui/Icon";
import Reveal from "../ui/Reveal";
import { PktTime, SectionHeader, StateBanner, StatusBadge } from "../ui/DataPrimitives";
import "./ScheduleBand.css";

function unwrap(payload) { return payload?.data ?? payload; }

function dateKey(value) {
  if (!value) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value));
  if (match) return match[1];
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const data = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return data.year + "-" + data.month + "-" + data.day;
}

function shiftDate(key, offset) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

function isOfflineFailure(error) {
  return error?.name === "TypeError" || /failed to fetch|network|connection|disconnected|load failed/i.test(error?.message || "");
}

export default function ScheduleBand() {
  const [festival, setFestival] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [festivalError, setFestivalError] = useState("");
  const [eventsError, setEventsError] = useState("");
  const [offline, setOffline] = useState(false);
  const railRef = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFestivalError("");
    setEventsError("");
    setOffline(false);
    const [homeResult, eventsResult] = await Promise.allSettled([
      apiRequest("/home"),
      apiRequest("/events?page=1")
    ]);

    if (homeResult.status === "fulfilled") {
      setFestival(unwrap(homeResult.value) || null);
    } else {
      setFestivalError(homeResult.reason?.message || "Festival dates could not be loaded.");
    }

    if (eventsResult.status === "fulfilled") {
      const data = unwrap(eventsResult.value);
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } else {
      setEventsError(eventsResult.reason?.message || "Registration windows could not be loaded.");
    }

    const failures = [homeResult, eventsResult].filter((result) => result.status === "rejected").map((result) => result.reason);
    setOffline((typeof navigator !== "undefined" && !navigator.onLine) || failures.some(isOfflineFailure));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const days = useMemo(() => {
    const first = dateKey(festival?.firstFestivalDate);
    return [0, 1, 2].map((offset) => ({
      date: first ? shiftDate(first, offset) : "",
      number: offset + 1
    }));
  }, [festival]);

  // festivalClockAt is a server-managed simulated clock formatted in Pakistan local time.
  // Its YYYY-MM-DD prefix is the official current festival day, not the visitor's device day.
  const current = dateKey(festival?.festivalClockAt);

  function moveRail(direction) {
    const rail = railRef.current;
    if (!rail) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    rail.scrollBy({ left: direction * 320, behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <section id="schedule" className="fms-schedule-band" aria-labelledby="fms-schedule-title">
      <div className="fms-container">
        <div className="fms-schedule-band__header">
          <Reveal><SectionHeader eyebrow="04 / SCHEDULE" title="THREE DAYS. ONE RAIL." description="The P27 festival spans three consecutive calendar days. See the published session program for venues and times."/></Reveal>
          <div className="fms-schedule-band__controls">
            <button type="button" onClick={() => moveRail(-1)} aria-label="Scroll festival dates left"><Icon name="arrow" size={18}/></button>
            <button type="button" onClick={() => moveRail(1)} aria-label="Scroll festival dates right"><Icon name="arrow" size={18}/></button>
          </div>
        </div>

        {loading && <div className="fms-schedule-loading" role="status" aria-live="polite">Loading festival dates and registration windows…</div>}
        {!loading && festivalError && <StateBanner type={offline ? "offline" : "error"} title="Festival dates are unavailable" onRetry={load}>{festivalError}</StateBanner>}

        {!loading && <div className="fms-schedule-rail" ref={railRef} role="region" aria-label="Three-day festival calendar" tabIndex="0">
          {days.map((day) => {
            const isLive = Boolean(day.date) && day.date === current;
            return (
              <article className={"fms-schedule-day " + (isLive ? "is-live" : "")} key={day.number}>
                <div className="fms-schedule-day__top">
                  <span className="fms-mono">DAY {String(day.number).padStart(2, "0")}</span>
                  {isLive && <StatusBadge status="Live"/>}
                </div>
                {day.date ? <PktTime value={day.date} dateOnly/> : <span className="fms-schedule-day__date-unset">DATE NOT CONFIGURED</span>}
                <h3>Festival day {String(day.number).padStart(2, "0")}</h3>
                <div className="fms-schedule-day__empty">
                  <Icon name="calendar" size={18}/>
                  <p><a href="/program">View the session program</a> for venues and times.</p>
                </div>
              </article>
            );
          })}
        </div>}

        {!loading && !festivalError && !dateKey(festival?.firstFestivalDate) && <StateBanner type="empty" title="Festival dates are not configured">The administrator has not configured the first festival date yet. Day labels remain visible while dates are pending.</StateBanner>}

        <div className="fms-registration-windows">
          <div className="fms-registration-windows__heading">
            <span className="fms-mono">REGISTRATION WINDOWS</span>
            <p>These are registration periods, not session start times.</p>
          </div>
          {loading && <div className="fms-schedule-loading">Loading event windows…</div>}
          {!loading && eventsError && <StateBanner type={offline ? "offline" : "error"} title="Registration windows are unavailable" onRetry={load}>{eventsError}</StateBanner>}
          {!loading && !eventsError && !events.length && <StateBanner type="empty" title="No published windows available">Published event windows appear here when organizers release events.</StateBanner>}
          {!loading && !eventsError && events.length > 0 && <div className="fms-registration-windows__list">
            {events.slice(0, 6).map((event) => (
              <div className="fms-registration-row" key={event.code}>
                <div><span className="fms-mono">{event.code}</span><strong>{event.title}</strong></div>
                <PktTime start={event.openingAt} end={event.closingAt}/>
                <StatusBadge status={event.state}/>
              </div>
            ))}
          </div>}
        </div>
      </div>
    </section>
  );
}
