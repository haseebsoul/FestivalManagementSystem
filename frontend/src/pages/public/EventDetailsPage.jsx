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
import {
  describeTask2Conflict, getParticipantAvailability, isTask2Offline,
  submitParticipantEntry, unwrapTask2
} from "../../services/task2Api";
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
  const [availability, setAvailability] = useState(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [availabilityOffline, setAvailabilityOffline] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registrationFeedback, setRegistrationFeedback] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);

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

  const loadAvailability = useCallback(async (signal) => {
    if (user?.role !== "participant") {
      setAvailability(null);
      setAvailabilityError("");
      setAvailabilityLoading(false);
      return;
    }
    setAvailabilityLoading(true);
    setAvailabilityError("");
    setAvailabilityOffline(false);
    try {
      const response = await getParticipantAvailability(code, { signal });
      setAvailability(unwrapTask2(response) || null);
    } catch (requestError) {
      if (requestError.name === "AbortError") return;
      setAvailability(null);
      setAvailabilityError(requestError.message || "Your event availability could not be loaded.");
      setAvailabilityOffline(isTask2Offline(requestError));
    } finally {
      if (!signal?.aborted) setAvailabilityLoading(false);
    }
  }, [code, user?.role]);

  useEffect(() => {
    const controller = new AbortController();
    setRegistrationFeedback(null);
    loadEvent(controller.signal);
    return () => controller.abort();
  }, [loadEvent]);

  useEffect(() => {
    const controller = new AbortController();
    loadAvailability(controller.signal);
    return () => controller.abort();
  }, [loadAvailability]);

  async function registerForEvent() {
    if (user?.role !== "participant" || event?.format !== "Workshop" ||
        availability?.state !== "Open" || registering || availability?.myEntry) return;
    setRegistering(true);
    setRegistrationFeedback(null);
    try {
      const idempotencyKey = globalThis.crypto?.randomUUID?.();
      const response = await submitParticipantEntry(code, {}, idempotencyKey);
      const data = unwrapTask2(response);
      const status = data?.entry?.status;
      setRegistrationFeedback({
        kind: "success",
        message: status === "waiting"
          ? "Your Workshop entry is on the waiting list."
          : status === "confirmed"
            ? "Your Workshop entry is confirmed."
            : "The festival service recorded your entry request."
      });
      await loadAvailability();
    } catch (requestError) {
      const conflict = describeTask2Conflict(requestError, "The Workshop entry could not be completed.");
      setRegistrationFeedback({
        kind: "error",
        title: conflict.title,
        message: conflict.message
      });
      if ([403, 409, 422].includes(requestError.status)) await loadAvailability();
    } finally {
      setRegistering(false);
    }
  }

  const isOpen = availability?.state === "Open";
  const canRegister = user?.role === "participant" && event?.format === "Workshop" &&
    isOpen && !availability?.myEntry;
  const registrationUnavailable = availability && !isOpen
    ? availability.state === "Closed"
      ? "Registration has closed for this event."
      : availability.state === "Upcoming"
        ? "Registration has not opened yet."
        : "Registration is not currently available for this event."
    : "";

  // Participants retain their personalized availability response and myEntry
  // state. Visitors and other roles use the public event-detail snapshot.
  const displayedAvailability =
    user?.role === "participant" && availability
      ? availability
      : event;

  const hasAvailabilityCounts =
    Number.isFinite(displayedAvailability?.occupied) &&
    Number.isFinite(displayedAvailability?.vacancies);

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
                <img src={!imageFailed && event.imageUrl ? event.imageUrl : eventCoverFor(event)} alt={event.title ? event.title + " poster" : "Event poster"} width="1280" height="800" fetchPriority="high" onError={() => setImageFailed(true)}/>
                <span className="fms-event-details-cover__code fms-mono">{event.code}</span>
                <span className="fms-event-details-cover__format">{event.format}</span>
              </div>

              <header className="fms-event-details-heading">
                <div>
                  <span className="fms-mono">{event.code} / {event.format}</span>
                  <h1 className="fms-display">{event.title}</h1>
                </div>
                <StatusBadge status={availability?.state || event.state || "Status unavailable"}/>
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

                  {hasAvailabilityCounts && (
                    <div className="fms-event-fact fms-task2-availability" aria-label="Current registration availability">
                      <small>
                        Places / queue · {user?.role === "participant" && availability
                          ? "participant snapshot"
                          : "public snapshot"}
                      </small>
                      <strong>
                        {displayedAvailability.occupied} occupied · {displayedAvailability.vacancies} vacant
                      </strong>
                      <span>
                        {displayedAvailability.queueSize ?? 0} waiting claims
                      </span>
                    </div>
                  )}

                  {user?.role === "participant" && availabilityLoading && <Skeleton height={36}/>}
                  {user?.role === "participant" && availabilityError && (
                    <StateBanner type={availabilityOffline ? "offline" : "error"} title="Availability is unavailable" onRetry={() => loadAvailability()}>{availabilityError}</StateBanner>
                  )}
                  <p className="fms-event-details-timezone">All event registration windows use Asia/Karachi (UTC+05:00).</p>
                  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                    <Button as={Link} to="/program" variant="outline" size="sm">Festival program</Button>
                    {event.format === "Competition" && (
                      <Button as={Link} to={"/results/" + encodeURIComponent(event.code)} variant="outline" size="sm">Published results</Button>
                    )}
                  </div>

                  {canRegister && (
                    <Button variant="primary" size="lg" block loading={registering} onClick={registerForEvent} iconAfter="arrow-up-right">
                      Register for this Workshop
                    </Button>
                  )}

                  {user?.role === "participant" && event.format === "Competition" && isOpen && (
                    <Button as={Link} to={"/participant/teams?eventCode=" + encodeURIComponent(code)} variant="primary" size="lg" iconAfter="arrow-up-right">
                      Open Competition teams
                    </Button>
                  )}

                  {user?.role === "participant" && availability?.myEntry && (
                    <div className="fms-event-registration-note">
                      <Icon name="lock" size={16}/>
                      <span>
                        Your current entry status is <strong>{availability.myEntry.status}</strong>. Review it in <Link to="/participant/history">Entry history</Link>.
                      </span>
                    </div>
                  )}

                  {!user && (
                    <Button as={Link} to="/login" state={{ from: location.pathname }} variant="primary" size="lg" iconAfter="arrow-up-right">
                      Log in to register
                    </Button>
                  )}

                  {user && user.role !== "participant" && (
                    <div className="fms-event-registration-note">
                      <Icon name="lock" size={16}/>
                      Participant accounts are required to enter events.
                    </div>
                  )}

                  {registrationUnavailable && user?.role === "participant" && !availability?.myEntry && (
                    <div className="fms-event-registration-note">
                      <Icon name="clock" size={16}/>
                      {registrationUnavailable}
                    </div>
                  )}

                  {registrationFeedback && (
                    <div className={"fms-event-registration-feedback fms-event-registration-feedback--" + registrationFeedback.kind} role={registrationFeedback.kind === "error" ? "alert" : "status"} aria-live="polite">
                      <Icon name={registrationFeedback.kind === "success" ? "check" : "warning"} size={17}/>
                      <span>{registrationFeedback.title && <strong>{registrationFeedback.title}: </strong>}{registrationFeedback.message}</span>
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