import { useEffect, useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../../services/api";
import PublicLayout from "../../layouts/public/PublicLayout";
import { formatDate, unwrap } from "../../utils/publicPageUtils";
import "./EventsPage.css";

export default function EventsPage() {
  const [filters, setFilters] = useState({
    search: "",
    format: "",
    state: "",
    sort: "",
    page: 1
  });
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadEvents(currentFilters = filters) {
    setLoading(true);
    setError("");

    const params = new URLSearchParams();
    Object.entries(currentFilters).forEach(([key, value]) => {
      if (value !== "" && value !== null && value !== undefined) {
        params.set(key, String(value));
      }
    });

    try {
      const payload = unwrap(await apiRequest(`/events?${params.toString()}`));
      const list = Array.isArray(payload) ? payload : (
        payload?.events || payload?.results || payload?.items || []
      );

      setEvents(list);
      setPagination(payload?.pagination || {});
      setTotal(
        payload?.total ??
        payload?.totalResults ??
        payload?.resultCount ??
        payload?.pagination?.total ??
        list.length
      );
    } catch (err) {
      setError(err.message);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents(filters);
    // loadEvents is intentionally driven by the serialized filter state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  }

  function clearFilters() {
    setFilters({ search: "", format: "", state: "", sort: "", page: 1 });
  }

  const currentPage = pagination?.page || filters.page;
  const totalPages = pagination?.totalPages || 1;

  return (
    <PublicLayout>
      <main className="page-container">
        <div className="page-heading">
          <span className="eyebrow">DISCOVER · PARTICIPATE · COMPETE</span>
          <h1>Events</h1>
          <p>Find the right workshop or competition and secure your place.</p>
        </div>

        <section className="filter-panel">
          <div className="filter-search">
            <label htmlFor="event-search">Search events</label>
            <input
              id="event-search"
              value={filters.search}
              onChange={(e) => updateFilter("search", e.target.value)}
              placeholder="Search by event title..."
            />
          </div>

          <div className="filter-field">
            <label htmlFor="event-format">Format</label>
            <select id="event-format" value={filters.format}
              onChange={(e) => updateFilter("format", e.target.value)}>
              <option value="">All formats</option>
              <option value="Workshop">Workshop</option>
              <option value="Competition">Competition</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="event-state">Registration state</label>
            <select id="event-state" value={filters.state}
              onChange={(e) => updateFilter("state", e.target.value)}>
              <option value="">All states</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Open">Open</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div className="filter-field">
            <label htmlFor="event-sort">Sort by</label>
            <select id="event-sort" value={filters.sort}
              onChange={(e) => updateFilter("sort", e.target.value)}>
              <option value="">Default order</option>
              <option value="fee">Fee</option>
              <option value="closing">Closing time</option>
            </select>
          </div>

          <button className="button button-secondary clear-button" onClick={clearFilters}>
            Clear Filters
          </button>
        </section>

        <div className="results-heading">
          <span>{total} results</span>
          {loading && <span className="muted-text">Loading events...</span>}
        </div>

        {error && <div className="notice notice-error">{error}</div>}

        {!loading && !error && events.length === 0 && (
          <div className="empty-state">
            <span className="empty-icon">⌕</span>
            <h2>No events found</h2>
            <p>Try changing your search or filters.</p>
            <button className="button button-secondary" onClick={clearFilters}>
              Clear Filters
            </button>
          </div>
        )}

        <div className="event-grid">
          {events.map((event) => (
            <article className="event-card" key={event.code}>
              <div className="event-card-top">
                <span className="event-code">{event.code}</span>
                <span className={`state-pill state-${String(event.state || "").toLowerCase()}`}>
                  {event.state || "Unknown"}
                </span>
              </div>
              <span className="event-format">{event.format}</span>
              <h2>{event.title}</h2>
              <div className="event-card-meta">
                <span>Registration closes</span>
                <strong>{formatDate(event.closingAt)}</strong>
              </div>
              <div className="event-card-bottom">
                <strong>{Number(event.fee) === 0 ? "Free" : `PKR ${event.fee}`}</strong>
                <Link to={`/events/${event.code}`}>View Details ↗</Link>
              </div>
            </article>
          ))}
        </div>

        {events.length > 0 && (
          <div className="pagination">
            <button className="button button-secondary" disabled={currentPage <= 1}
              onClick={() => updateFilter("page", currentPage - 1)}>
              Previous
            </button>
            <span>Page {currentPage} of {totalPages}</span>
            <button className="button button-secondary" disabled={currentPage >= totalPages}
              onClick={() => updateFilter("page", currentPage + 1)}>
              Next
            </button>
          </div>
        )}
      </main>
    </PublicLayout>
  );
}
