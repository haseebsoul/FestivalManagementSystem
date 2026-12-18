import { useEffect, useState } from "react";
import { apiRequest } from "../../../services/api";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { formatPakistanDate, unwrap } from "../../../utils/publicPageUtils";
import "./AdminFestival.css";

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

function pakistanCalendarDateInput(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const get = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function displayClock(value) {
  if (!value) return "Not configured";
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export default function AdminFestival() {
  const [festival, setFestival] = useState(null);
  const [form, setForm] = useState({
    title: "",
    firstFestivalDate: ""
  });
  const [initialClock, setInitialClock] = useState("");
  const [nextClock, setNextClock] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [advancingClock, setAdvancingClock] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const datesLocked = Boolean(festival?.datesLocked || festival?.datesLockedAt);
  const currentClockInput = pakistanDateTimeInput(festival?.festivalClockAt);
  const clockCanAdvance = Boolean(
    nextClock &&
    currentClockInput &&
    nextClock > currentClockInput
  );

  async function loadFestival() {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest("/admin/festival");
      const payload = unwrap(response);
      const data = payload?.festival || payload;

      setFestival(data);
      setForm({
        title: data?.title || "",
        firstFestivalDate: pakistanCalendarDateInput(data?.firstFestivalDate)
      });
      setNextClock(pakistanDateTimeInput(data?.festivalClockAt));
    } catch (err) {
      if (err.status === 404) {
        setFestival(null);
        setForm({ title: "", firstFestivalDate: "" });
        setInitialClock("");
        setNextClock("");
      } else {
        setError(err.message || "Festival configuration could not be loaded.");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFestival();
  }, []);

  function updateForm(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveConfiguration(event) {
    event.preventDefault();
    setSavingConfig(true);
    setError("");
    setMessage("");

    const body = {
      title: form.title.trim(),
      firstFestivalDate: form.firstFestivalDate
    };

    if (!festival) body.initialClock = initialClock;

    try {
      await apiRequest("/admin/festival", {
        method: "PUT",
        body
      });
      setMessage(festival
        ? "Festival configuration saved."
        : "Festival created. You can now advance its clock.");
      await loadFestival();
    } catch (err) {
      const validation = err.payload?.errors
        ?.map((item) => item.message)
        .filter(Boolean)
        .join(" ");
      setError(validation || err.message || "Festival configuration could not be saved.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function advanceClock(event) {
    event.preventDefault();
    setAdvancingClock(true);
    setError("");
    setMessage("");

    try {
      await apiRequest("/admin/festival/clock", {
        method: "PATCH",
        body: { newClock: nextClock }
      });
      setMessage("The official festival clock has been advanced.");
      await loadFestival();
    } catch (err) {
      const validation = err.payload?.errors
        ?.map((item) => item.message)
        .filter(Boolean)
        .join(" ");
      setError(validation || err.message || "The festival clock could not be advanced.");
    } finally {
      setAdvancingClock(false);
    }
  }

  return (
    <DashboardLayout>
      <div className="p27-festival-heading">
        <span>ADMINISTRATION / FESTIVAL CONTROL</span>
        <h1>Festival configuration.</h1>
        <p>Set the festival identity, protect the date lock, and manage the simulated festival clock.</p>
      </div>

      {error && <div className="p27-festival-alert" role="alert">{error}</div>}
      {message && <div className="p27-festival-success" role="status">{message}</div>}

      {loading ? (
        <p className="p27-festival-muted">Loading festival configuration…</p>
      ) : (
        <>
          {datesLocked && (
            <div className="p27-festival-lock-warning" role="status">
              <strong>Festival dates are permanently locked.</strong>
              <span>
                An event has been published. The first festival date can no longer be changed.
              </span>
            </div>
          )}

          <section className="p27-festival-status">
            <div>
              <span>FESTIVAL PROFILE</span>
              <strong>{festival?.title || "Not configured"}</strong>
            </div>
            <div>
              <span>FIRST FESTIVAL DAY</span>
              <strong>{festival?.firstFestivalDate ? formatPakistanDate(festival.firstFestivalDate) : "Not set"}</strong>
            </div>
            <div>
              <span>DATE LOCK</span>
              <strong className={datesLocked ? "is-locked" : "is-editable"}>
                {datesLocked ? "LOCKED" : "EDITABLE"}
              </strong>
            </div>
          </section>

          <form className="p27-festival-form" onSubmit={saveConfiguration}>
            <header>
              <span>STEP 01 / FESTIVAL DETAILS</span>
              <h2>{festival ? "Update festival details." : "Create the festival profile."}</h2>
              <p>
                Set the official title and first calendar date. The festival spans
                three consecutive calendar days.
              </p>
            </header>

            <div className="p27-festival-field">
              <label htmlFor="p27-festival-title">Festival title</label>
              <input
                id="p27-festival-title"
                type="text"
                maxLength={200}
                required
                value={form.title}
                onChange={(event) => updateForm("title", event.target.value)}
              />
            </div>

            <div className="p27-festival-field">
              <label htmlFor="p27-festival-date">First festival date</label>
              <input
                id="p27-festival-date"
                type="date"
                required
                disabled={datesLocked}
                value={form.firstFestivalDate}
                onChange={(event) => updateForm("firstFestivalDate", event.target.value)}
              />
            </div>

            {!festival && (
              <div className="p27-festival-field">
                <label htmlFor="p27-festival-initial-clock">Initial simulated clock (Pakistan time)</label>
                <input
                  id="p27-festival-initial-clock"
                  type="datetime-local"
                  required
                  value={initialClock}
                  onChange={(event) => setInitialClock(event.target.value)}
                />
                <small>The initial clock must be at least seven days before the first festival date.</small>
              </div>
            )}

            <div className="p27-festival-form-footer">
              <span>TIMEZONE / ASIA-KARACHI · UTC+05:00</span>
              <button disabled={savingConfig || !form.title.trim() || !form.firstFestivalDate || (!festival && !initialClock)}>
                {savingConfig ? "Saving…" : festival ? "Save configuration" : "Create festival"}
              </button>
            </div>
          </form>

          {festival && (
            <form className="p27-festival-clock-form" onSubmit={advanceClock}>
              <header>
                <span>STEP 02 / OFFICIAL FESTIVAL TIME</span>
                <h2>Advance the festival clock.</h2>
                <p>
                  Current stored time:
                  <strong>{displayClock(festival.festivalClockAt)}</strong>
                </p>
              </header>

              <div className="p27-festival-field">
                <label htmlFor="p27-festival-next-clock">Advance clock to (Pakistan time)</label>
                <input
                  id="p27-festival-next-clock"
                  type="datetime-local"
                  min={currentClockInput || undefined}
                  required
                  value={nextClock}
                  onChange={(event) => setNextClock(event.target.value)}
                />
                <small>The festival clock can only move forward, never backward.</small>
              </div>

              <div className="p27-festival-form-footer">
                <span>ALL REGISTRATION WINDOWS FOLLOW THIS CLOCK</span>
                <button disabled={advancingClock || !clockCanAdvance}>
                  {advancingClock ? "Advancing…" : "Advance clock"}
                </button>
              </div>
              {nextClock && !clockCanAdvance && (
                <p className="p27-festival-validation">
                  Select a date and time later than the currently stored festival clock.
                </p>
              )}
            </form>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
