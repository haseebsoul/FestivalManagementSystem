import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../services/api";
import PublicLayout from "../../layouts/public/PublicLayout";
import { formatDate, unwrap } from "../../utils/publicPageUtils";
import "./EventsPage.css";

const INITIAL_FILTERS = {
  search: "",
  format: "",
  state: "",
  sort: "",
  page: 1
};

export default function EventsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 6,
    totalResults: 0,
    totalPages: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadEvents() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== "" && value !== null && value !== undefined) {
          params.set(key, String(value));
        }
      });

      try {
        const response = await apiRequest(`/events?${params.toString()}`, {
          signal: controller.signal
        });
        const payload = unwrap(response);
        const list = Array.isArray(payload)
          ? payload
          : payload?.events || payload?.results || payload?.items || [];

        if (!active) return;

        setEvents(list);
        setPagination(payload?.pagination || {
          page: filters.page,
          pageSize: list.length,
          totalResults: list.length,
          totalPages: list.length ? 1 : 0
        });
      } catch (err) {
        if (!active || err.name === "AbortError") return;
        setError(err.message || "Events could not be loaded.");
        setEvents([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEvents();

    return () => {
      active = false;
      controller.abort();
    };
  }, [filters]);

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  }

  function clearFilters() {
    setFilters(INITIAL_FILTERS);
  }

  const currentPage = pagination.page || filters.page;
  const totalPages = pagination.totalPages || 0;
  const totalResults = pagination.totalResults ?? events.length;

  return (
    <PublicLayout>
      <main className="p27-events-page">
        <header className="p27-events-heading">
          <span className="p27-events-eyebrow">P27 / EVENT DIRECTORY</span>
          <h1>Events worth showing up for.</h1>
          <p>
            Explore published workshops and competitions. Registration status
            follows the official festival clock.
          </p>
        </header>

        <section className="p27-event-filters" aria-label="Filter events">
          <div className="p27-event-filter p27-event-filter--search">
            <label htmlFor="p27-event-search">Search by title</label>
            <input
              id="p27-event-search"
              type="search"
              value={filters.search}
              onChange={(event) => updateFilter("search", event.target.value)}
              placeholder="Search the event directory"
            />
          </div>

          <div className="p27-event-filter">
            <label htmlFor="p27-event-format">Format</label>
            <select
              id="p27-event-format"
              value={filters.format}
              onChange={(event) => updateFilter("format", event.target.value)}
            >
              <option value="">All formats</option>
              <option value="Workshop">Workshop</option>
              <option value="Competition">Competition</option>
            </select>
          </div>

          <div className="p27-event-filter">
            <label htmlFor="p27-event-state">Registration state</label>
            <select
              id="p27-event-state"
              value={filters.state}
              onChange={(event) => updateFilter("state", event.target.value)}
            >
              <option value="">All states</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div className="p27-event-filter">
            <label htmlFor="p27-event-sort">Sort by</label>
            <select
              id="p27-event-sort"
              value={filters.sort}
              onChange={(event) => updateFilter("sort", event.target.value)}
            >
              <option value="">Festival order</option>
              <option value="fee">Registration fee</option>
              <option value="closing">Closing time</option>
            </select>
          </div>

          <button
            type="button"
            className="p27-event-clear"
            onClick={clearFilters}
            disabled={loading && filters === INITIAL_FILTERS}
          >
            Clear filters
          </button>
        </section>

        <div className="p27-events-results" aria-live="polite">
          <span>{loading ? "Updating directory…" : `${totalResults} published events`}</span>
          <span>PAGE {String(currentPage).padStart(2, "0")}</span>
        </div>

        {error && (
          <div className="p27-events-alert" role="alert">
            {error}
          </div>
        )}

        {!loading && !error && events.length === 0 && (
          <section className="p27-events-empty">
            <span>NO MATCHING EVENTS</span>
            <h2>Nothing matches these filters.</h2>
            <p>Try a different title or clear the selected filters.</p>
            <button type="button" onClick={clearFilters}>Reset directory</button>
          </section>
        )}

        <div className="p27-events-grid" aria-busy={loading}>
          {events.map((event) => (
            <article className="p27-event-item" key={event.id || event.code}>
              <div className="p27-event-item__art">
                <span>{event.code}</span>
                <strong>{event.format === "Workshop" ? "W" : "C"}</strong>
                <small>TECHFEST / P27</small>
              </div>

              <div className="p27-event-item__body">
                <div className="p27-event-item__meta">
                  <span>{event.format}</span>
                  <strong className={`p27-event-state p27-event-state--${String(event.state || "").toLowerCase()}`}>
                    {event.state}
                  </strong>
                </div>
                <h2>{event.title}</h2>
                <div className="p27-event-item__facts">
                  <div>
                    <span>REGISTRATION CLOSES</span>
                    <time>{formatDate(event.closingAt)}</time>
                  </div>
                  <strong>{Number(event.fee) === 0 ? "FREE" : `PKR ${Number(event.fee).toLocaleString("en-PK")}`}</strong>
                </div>
                <Link to={`/events/${encodeURIComponent(event.code)}`}>
                  View event details <span aria-hidden="true">↗</span>
                </Link>
              </div>
            </article>
          ))}
        </div>

        {totalPages > 1 && (
          <nav className="p27-events-pagination" aria-label="Event pages">
            <button
              type="button"
              disabled={loading || currentPage <= 1}
              onClick={() => updateFilter("page", currentPage - 1)}
            >
              Previous
            </button>
            <span>{currentPage} / {totalPages}</span>
            <button
              type="button"
              disabled={loading || currentPage >= totalPages}
              onClick={() => updateFilter("page", currentPage + 1)}
            >
              Next
            </button>
          </nav>
        )}
      </main>
    </PublicLayout>
  );
}
