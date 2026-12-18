import { useMemo, useState } from "react";
import { apiRequest } from "../../../services/api";
import "./EventEditor.css";

const EMPTY_EVENT = {
  code: "",
  title: "",
  description: "",
  format: "Workshop",
  capacity: 24,
  fee: 0,
  openingAt: "",
  closingAt: ""
};

function pakistanDateTimeInput(value) {
  if (!value) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date(value));

  const get = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function pakistanInputMilliseconds(value) {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})$/.exec(value || "");
  if (!match) return new Date(value).getTime();

  const [, year, month, day, hour, minute] = match;
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour) - 5,
    Number(minute)
  );
}

function countOverlappingWorkshops(form, existingEvents, currentId) {
  if (form.format !== "Workshop" || !form.openingAt || !form.closingAt) return 0;

  const opening = pakistanInputMilliseconds(form.openingAt);
  const closing = pakistanInputMilliseconds(form.closingAt);
  if (!Number.isFinite(opening) || !Number.isFinite(closing) || opening >= closing) return 0;

  return existingEvents.filter((event) => {
    const eventId = event.id || event._id;
    if (
      eventId === currentId ||
      event.format !== "Workshop" ||
      event.publicationStatus !== "Published"
    ) return false;

    const otherOpening = new Date(event.openingAt).getTime();
    const otherClosing = new Date(event.closingAt).getTime();

    return Number.isFinite(otherOpening) &&
      Number.isFinite(otherClosing) &&
      otherOpening < closing &&
      otherClosing > opening;
  }).length;
}

export default function EventEditor({
  event = null,
  existingEvents = [],
  onSaved,
  onCancel
}) {
  const eventId = event?.id || event?._id || null;
  const [form, setForm] = useState(event ? {
    code: event.code || "",
    title: event.title || "",
    description: event.description || "",
    format: event.format || "Workshop",
    capacity: event.capacity ?? 24,
    fee: event.fee ?? 0,
    openingAt: pakistanDateTimeInput(event.openingAt),
    closingAt: pakistanDateTimeInput(event.closingAt)
  } : EMPTY_EVENT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const overlapCount = useMemo(
    () => countOverlappingWorkshops(form, existingEvents, eventId),
    [form, existingEvents, eventId]
  );

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    setSaving(true);
    setError("");

    const body = {
      ...form,
      code: form.code.trim().toUpperCase(),
      title: form.title.trim(),
      description: form.description.trim(),
      capacity: Number(form.capacity),
      fee: Number(form.fee)
    };

    try {
      if (eventId) {
        const { code, ...updateBody } = body;
        await apiRequest(`/organizer/events/${eventId}`, {
          method: "PUT",
          body: updateBody
        });
      } else {
        await apiRequest("/organizer/events", {
          method: "POST",
          body
        });
      }

      await onSaved?.();
    } catch (err) {
      setError(err.message || "The event could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="p27-event-editor" onSubmit={submit}>
      <header className="p27-event-editor__heading">
        <div>
          <span>{eventId ? "EVENT / UPDATE" : "EVENT / NEW DRAFT"}</span>
          <h2>{eventId ? "Edit event details." : "Create an event draft."}</h2>
        </div>
        <button type="button" onClick={onCancel}>Close editor</button>
      </header>

      {error && <div className="p27-event-editor__alert" role="alert">{error}</div>}

      {overlapCount >= 2 && (
        <div className="p27-event-editor__warning" role="status">
          This workshop overlaps with {overlapCount} already published workshops.
          The server will reject publication when the two-workshop overlap limit is exceeded.
          This draft can still be saved.
        </div>
      )}

      <div className="p27-event-editor__grid">
        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-code">Event code</label>
          <input
            id="p27-event-code"
            required
            maxLength={30}
            pattern="[A-Za-z0-9]+"
            disabled={Boolean(eventId)}
            value={form.code}
            onChange={(e) => update("code", e.target.value.toUpperCase())}
            placeholder="ROBOWORKSHOP"
          />
        </div>

        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-title">Event title</label>
          <input
            id="p27-event-title"
            required
            maxLength={150}
            value={form.title}
            onChange={(e) => update("title", e.target.value)}
          />
        </div>

        <div className="p27-event-editor__field p27-event-editor__field--wide">
          <label htmlFor="p27-event-description">Description</label>
          <textarea
            id="p27-event-description"
            required
            maxLength={5000}
            rows={5}
            value={form.description}
            onChange={(e) => update("description", e.target.value)}
          />
        </div>

        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-format">Event format</label>
          <select
            id="p27-event-format"
            value={form.format}
            onChange={(e) => update("format", e.target.value)}
          >
            <option value="Workshop">Workshop</option>
            <option value="Competition">Competition</option>
          </select>
        </div>

        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-capacity">Capacity (1–24)</label>
          <input
            id="p27-event-capacity"
            type="number"
            min="1"
            max="24"
            step="1"
            required
            value={form.capacity}
            onChange={(e) => update("capacity", e.target.value)}
          />
        </div>

        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-fee">Registration fee (PKR)</label>
          <input
            id="p27-event-fee"
            type="number"
            min="0"
            max="6000"
            step="1"
            required
            value={form.fee}
            onChange={(e) => update("fee", e.target.value)}
          />
        </div>

        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-opening">Registration opens (Pakistan time)</label>
          <input
            id="p27-event-opening"
            type="datetime-local"
            required
            value={form.openingAt}
            onChange={(e) => update("openingAt", e.target.value)}
          />
        </div>

        <div className="p27-event-editor__field">
          <label htmlFor="p27-event-closing">Registration closes (Pakistan time)</label>
          <input
            id="p27-event-closing"
            type="datetime-local"
            required
            value={form.closingAt}
            onChange={(e) => update("closingAt", e.target.value)}
          />
        </div>
      </div>

      <p className="p27-event-editor__hint">
        New events are saved as drafts. The server remains responsible for
        festival-date validation, ownership, capacity rules, and workshop overlap limits.
      </p>

      <div className="p27-event-editor__actions">
        <button className="p27-event-editor__save" disabled={saving}>
          {saving ? "Saving draft…" : eventId ? "Save event changes" : "Create event draft"}
        </button>
        <button type="button" className="p27-event-editor__cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
