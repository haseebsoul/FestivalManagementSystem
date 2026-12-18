import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { apiRequest } from "../../services/api";
import { unwrap } from "../../utils/publicPageUtils";
import PublicLayout from "../../layouts/public/PublicLayout";
import EventCard from "../../components/events/EventCard";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { Skeleton, StateBanner } from "../../components/ui/DataPrimitives";
import "./EventsPage.css";

const FORMATS = ["Workshop", "Competition"];
const STATES = ["Upcoming", "Open", "Closed"];
const SORTS = ["default", "fee", "closing"];

function readFilters(params) {
  const pageValue = Number.parseInt(params.get("page") || "1", 10);
  return {
    search: params.get("search") || "",
    format: FORMATS.includes(params.get("format")) ? params.get("format") : "",
    state: STATES.includes(params.get("state")) ? params.get("state") : "",
    sort: SORTS.includes(params.get("sort")) ? params.get("sort") : "default",
    page: Number.isFinite(pageValue) ? Math.max(1, pageValue) : 1
  };
}

function EventSkeleton() {
  return (
    <div className="fms-events-skeleton" aria-hidden="true">
      <Skeleton height={190} rounded="0" />
      <div className="fms-events-skeleton__body">
        <Skeleton width="35%" height={10} />
        <Skeleton width="78%" height={22} />
        <Skeleton width="100%" height={38} />
        <Skeleton width="52%" height={12} />
      </div>
    </div>
  );
}

export default function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();
  const filters = useMemo(
    () => readFilters(new URLSearchParams(queryString)),
    [queryString]
  );

  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 6,
    totalResults: 0,
    totalPages: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);

  const loadEvents = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    setOffline(false);

    const params = new URLSearchParams();
    if (filters.search.trim()) params.set("search", filters.search.trim());
    if (filters.format) params.set("format", filters.format);
    if (filters.state) params.set("state", filters.state);
    if (filters.sort !== "default") params.set("sort", filters.sort);
    if (filters.page > 1) params.set("page", String(filters.page));

    try {
      const response = await apiRequest("/events?" + params.toString(), { signal });
      const data = unwrap(response);
      const list = Array.isArray(data?.events) ? data.events : [];
      setEvents(list);
      setPagination(data?.pagination || {
        page: filters.page,
        pageSize: 6,
        totalResults: list.length,
        totalPages: list.length ? 1 : 0
      });
    } catch (requestError) {
      if (requestError.name === "AbortError") return;
      setEvents([]);
      setPagination({ page: filters.page, pageSize: 6, totalResults: 0, totalPages: 0 });
      setError(requestError.message || "Published events could not be loaded.");
      setOffline((typeof navigator !== "undefined" && !navigator.onLine) || requestError instanceof TypeError);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    loadEvents(controller.signal);
    return () => controller.abort();
  }, [loadEvents]);

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value === null || value === "" || (key === "sort" && value === "default")) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
    if (key !== "page") next.delete("page");
    setSearchParams(next, { replace: key === "search" });
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams());
  }

  const currentPage = pagination.page || filters.page;
  const totalPages = pagination.totalPages || 0;
  const totalResults = pagination.totalResults ?? events.length;
  const pageNumbers = useMemo(() => {
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    const end = Math.min(totalPages, start + 4);
    return Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  }, [currentPage, totalPages]);

  return (
    <PublicLayout>
      <div className="fms-events-page">
        <div className="fms-container">
          <header className="fms-events-heading">
            <span className="fms-mono">P27 / EVENT DIRECTORY</span>
            <h1 className="fms-display">FIND YOUR EVENT.</h1>
            <p>Browse published Workshops and Competitions. Registration state follows the official festival clock.</p>
          </header>

          <section className="fms-events-toolbar" aria-label="Search, filter and sort events">
            <div className="fms-events-search">
              <Icon name="search" size={18} />
              <label className="fms-sr-only" htmlFor="fms-event-search">Search event titles</label>
              <input
                id="fms-event-search"
                type="search"
                placeholder="Search by event title"
                value={filters.search}
                onChange={(event) => updateParam("search", event.target.value)}
              />
              {filters.search && (
                <button type="button" aria-label="Clear search" onClick={() => updateParam("search", "")}>
                  <Icon name="close" size={15} />
                </button>
              )}
            </div>

            <div className="fms-events-filter-group">
              <span>FORMAT</span>
              <div role="group" aria-label="Filter by event format">
                {["", ...FORMATS].map((value) => (
                  <button
                    key={value || "all-formats"}
                    type="button"
                    className={filters.format === value ? "is-active" : ""}
                    aria-pressed={filters.format === value}
                    onClick={() => updateParam("format", value)}
                  >{value || "All formats"}</button>
                ))}
              </div>
            </div>

            <div className="fms-events-filter-group">
              <span>REGISTRATION</span>
              <div role="group" aria-label="Filter by registration state">
                {["", ...STATES].map((value) => (
                  <button
                    key={value || "all-states"}
                    type="button"
                    className={filters.state === value ? "is-active" : ""}
                    aria-pressed={filters.state === value}
                    onClick={() => updateParam("state", value)}
                  >{value || "All states"}</button>
                ))}
              </div>
            </div>

            <label className="fms-events-sort" htmlFor="fms-event-sort">
              <span>SORT BY</span>
              <select id="fms-event-sort" value={filters.sort} onChange={(event) => updateParam("sort", event.target.value)}>
                <option value="default">Festival order</option>
                <option value="fee">Registration fee</option>
                <option value="closing">Closing time</option>
              </select>
            </label>

            <button className="fms-events-clear" type="button" onClick={clearFilters} disabled={!queryString}>
              Clear filters
            </button>
          </section>

          <div className="fms-events-results" aria-live="polite" aria-busy={loading}>
            <span>{loading ? "Updating directory" : totalResults + " published " + (totalResults === 1 ? "event" : "events")}</span>
            <span className="fms-mono">PAGE {String(currentPage).padStart(2, "0")}{totalPages ? " / " + String(totalPages).padStart(2, "0") : ""}</span>
          </div>

          {loading && (
            <div className="fms-events-grid" aria-label="Loading events">
              {Array.from({ length: 6 }, (_, index) => <EventSkeleton key={index} />)}
            </div>
          )}

          {!loading && error && (
            <StateBanner
              type={offline ? "offline" : "error"}
              title={offline ? "The event service is offline" : "The directory could not be loaded"}
              onRetry={() => loadEvents()}
            >{error}</StateBanner>
          )}

          {!loading && !error && events.length === 0 && (
            <StateBanner type="empty" title="No matching events">
              Try another title or remove one of the selected filters.
              <Button variant="outline" size="sm" onClick={clearFilters}>Clear all filters</Button>
            </StateBanner>
          )}

          {!loading && !error && events.length > 0 && (
            <div className="fms-events-grid">
              {events.map((event) => <EventCard event={event} key={event.code || event.id} />)}
            </div>
          )}

          {!loading && !error && totalPages > 1 && (
            <nav className="fms-events-pagination" aria-label="Event directory pages">
              <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => updateParam("page", currentPage - 1)}>Previous</Button>
              <div>
                {pageNumbers.map((page) => (
                  <button
                    key={page}
                    type="button"
                    className={page === currentPage ? "is-current" : ""}
                    aria-current={page === currentPage ? "page" : undefined}
                    onClick={() => updateParam("page", page)}
                  >{String(page).padStart(2, "0")}</button>
                ))}
              </div>
              <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => updateParam("page", currentPage + 1)}>Next</Button>
            </nav>
          )}

          <div className="fms-events-foot">
            <Link to="/">← Back to festival home</Link>
            <span className="fms-mono">P27 / ALL EVENT TIMES PKT</span>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
