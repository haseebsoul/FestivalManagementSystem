import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { apiRequest } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { unwrap } from "../../utils/publicPageUtils";
import PublicLayout from "../../layouts/public/PublicLayout";
import { eventCoverFor } from "../../components/events/EventCard";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import { PktTime, Skeleton, StateBanner, StatusBadge } from "../../components/ui/DataPrimitives";
import "./EventDetailsPage.css";

function moneyLabel(fee) {
  if (fee === undefined || fee === null) return "Not supplied";
  if (Number(fee) === 0) return "Free";
  return "PKR " + new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(Number(fee));
}

function DetailSkeleton() {
  return (
    <div className="fms-event-detail-skeleton" aria-label="Loading event details">
      <Skeleton height={350} rounded="0" />
      <div><Skeleton width="24%" height={12}/><Skeleton width="62%" height={42}/><Skeleton width="100%" height={90}/></div>
    </div>
  );
}

export default function EventDetailsPage() {
  const { code } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [offline, setOffline] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registrationFeedback, setRegistrationFeedback] = useState(null);

  const loadEvent = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    setNotFound(false);
    setOffline(false);
    setEvent(null);
    try {
      const response = await apiRequest("/events/" + encodeURIComponent(code), { signal });
      const data = unwrap(response);
      setEvent(data?.event || data || null);
    } catch (requestError) {
      if (requestError.name === "AbortError") return;
      setError(requestError.message || "Event details could not be loaded.");
      setNotFound(requestError.status === 404);
      setOffline((typeof navigator !== "undefined" && !navigator.onLine) || requestError instanceof TypeError);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    const controller = new AbortController();
    setRegistrationFeedback(null);
    loadEvent(controller.signal);
    return () => controller.abort();
  }, [loadEvent]);

  async function registerForEvent() {
    if (user?.role !== "participant" || event?.state !== "Open" || registering) return;
    setRegistering(true);
    setRegistrationFeedback(null);
    try {
      const response = await apiRequest(
        "/participant/events/" + encodeURIComponent(code) + "/register",
        { method: "POST", body: {} }
      );
      const data = unwrap(response);
      setRegistrationFeedback({
        kind: "success",
        message: data?.message || response?.message || "Your registration was received by the festival service."
      });
    } catch (requestError) {
      setRegistrationFeedback({
        kind: "error",
        message: requestError.message || "The registration could not be completed."
      });
    } finally {
      setRegistering(false);
    }
  }

  const isOpen = event?.state === "Open";
  const canRegister = user?.role === "participant" && isOpen;
  const registrationUnavailable = event && !isOpen
    ? event.state === "Closed"
      ? "Registration has closed for this event."
      : event.state === "Upcoming"
        ? "Registration has not opened yet."
        : "Registration is not currently available for this event."
    : "";

  return (
    <PublicLayout>
      <div className="fms-event-details-page">
        <div className="fms-container">
          <Link to="/events" className="fms-event-details-back"><Icon name="arrow" size={15}/> Event directory</Link>

          {loading && <DetailSkeleton/>}

          {!loading && error && (
            <div className="fms-event-details-state">
              <StateBanner
                type={offline ? "offline" : "error"}
                title={notFound ? "This event could not be found" : offline ? "The event service is offline" : "Event details could not be loaded"}
                onRetry={notFound ? undefined : () => loadEvent()}
              >{notFound ? "The event code does not match a published event in the directory." : error}</StateBanner>
              <Button as={Link} to="/events" variant="outline">Return to events</Button>
            </div>
          )}

          {!loading && !error && event && (
            <>
              <div className="fms-event-details-cover">
                <img src={eventCoverFor(event)} alt="" width="1280" height="800" fetchPriority="high"/>
                <span className="fms-event-details-cover__code fms-mono">{event.code}</span>
                <span className="fms-event-details-cover__format">{event.format}</span>
              </div>

              <header className="fms-event-details-heading">
                <div>
                  <span className="fms-mono">{event.code} / {event.format}</span>
                  <h1 className="fms-display">{event.title}</h1>
                </div>
                <StatusBadge status={event.state || "Status unavailable"}/>
              </header>

              <div className="fms-event-details-layout">
                <section className="fms-event-details-description" aria-labelledby="fms-event-description-title">
                  <span className="fms-mono">EVENT BRIEF</span>
                  <h2 id="fms-event-description-title">About this event</h2>
                  <p>{event.description || "No event description was provided."}</p>
                  {event.organizerName && (
                    <div className="fms-event-details-organizer">
                      <span className="fms-mono">ORGANIZED BY</span>
                      <strong>{event.organizerName}</strong>
                    </div>
                  )}
                </section>

                <aside className="fms-event-details-facts" aria-label="Registration details">
                  <span className="fms-mono">REGISTRATION DETAILS</span>
                  <div className="fms-event-fact"><small>Registration fee</small><strong>{moneyLabel(event.fee)}</strong></div>
                  <div className="fms-event-fact"><small>Maximum capacity</small><strong>{event.capacity ?? "Not supplied"}</strong></div>
                  <div className="fms-event-fact"><small>Registration opens</small><PktTime value={event.openingAt}/></div>
                  <div className="fms-event-fact"><small>Registration closes</small><PktTime value={event.closingAt}/></div>
                  <p className="fms-event-details-timezone">All event registration windows use Asia/Karachi (UTC+05:00).</p>

                  {canRegister && (
                    <Button variant="primary" size="lg" block loading={registering} onClick={registerForEvent} iconAfter="arrow-up-right">
                      Register for this event
                    </Button>
                  )}

                  {!user && (
                    <Button as={Link} to="/login" state={{ from: location.pathname }} variant="primary" size="lg" iconAfter="arrow-up-right">
                      Log in to register
                    </Button>
                  )}

                  {user && user.role !== "participant" && (
                    <div className="fms-event-registration-note">
                      <Icon name="lock" size={16}/>
                      Participant accounts are required to register for events.
                    </div>
                  )}

                  {registrationUnavailable && user?.role === "participant" && (
                    <div className="fms-event-registration-note">
                      <Icon name="clock" size={16}/>
                      {registrationUnavailable}
                    </div>
                  )}

                  {registrationFeedback && (
                    <div className={"fms-event-registration-feedback fms-event-registration-feedback--" + registrationFeedback.kind} role={registrationFeedback.kind === "error" ? "alert" : "status"} aria-live="polite">
                      <Icon name={registrationFeedback.kind === "success" ? "check" : "warning"} size={17}/>
                      <span>{registrationFeedback.message}</span>
                    </div>
                  )}
                </aside>
              </div>
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
