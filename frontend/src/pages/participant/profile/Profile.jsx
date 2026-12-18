import { useEffect, useState } from "react";
import { apiRequest } from "../../../services/api";
import { useAuth } from "../../../context/AuthContext";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { unwrap } from "../../../utils/publicPageUtils";
import "./Profile.css";

export default function ParticipantProfile() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: "", university: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/participant/profile")
      .then((response) => {
        if (!active) return;
        const payload = unwrap(response);
        const data = payload?.user || payload?.profile || payload;
        setProfile(data);
        setForm({
          name: data?.name || "",
          university: data?.university || ""
        });
      })
      .catch((err) => {
        if (active) setError(err.message || "Profile could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await apiRequest("/participant/profile", {
        method: "PATCH",
        body: form
      });
      const payload = unwrap(response);
      const updated = payload?.user || payload?.profile || payload;
      setProfile(updated);
      setForm({
        name: updated?.name || form.name,
        university: updated?.university || form.university
      });
      await refreshUser();
      setMessage(payload?.message || "Your profile has been updated.");
    } catch (err) {
      setError(err.message || "Profile could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout>
      <div className="p27-profile-heading">
        <span>PARTICIPANT / ACCOUNT</span>
        <h1>Profile details.</h1>
        <p>Review your account information and update the details permitted by your role.</p>
      </div>

      {loading && <p className="p27-profile-muted">Loading profile…</p>}
      {error && <div className="p27-profile-alert" role="alert">{error}</div>}
      {message && <div className="p27-profile-success" role="status">{message}</div>}

      {!loading && profile && (
        <form className="p27-profile-form" onSubmit={submit}>
          <div className="p27-profile-identity">
            <span>{(profile.name || user?.name || "P").trim().charAt(0).toUpperCase()}</span>
            <div>
              <strong>{profile.name || user?.name || "Participant"}</strong>
              <small>{profile.email || user?.email || "Email unavailable"}</small>
            </div>
          </div>

          <div className="p27-profile-readonly">
            <span>EMAIL ADDRESS</span>
            <strong>{profile.email || user?.email || "—"}</strong>
            <small>Email is managed by the authenticated account.</small>
          </div>

          <div className="p27-profile-readonly">
            <span>ACADEMIC DIVISION</span>
            <strong>{profile.academicDivision || profile.division || user?.academicDivision || "—"}</strong>
            <small>Academic division is not editable here.</small>
          </div>

          <div className="p27-profile-field">
            <label htmlFor="p27-profile-name">Full name</label>
            <input
              id="p27-profile-name"
              required
              maxLength={120}
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
            />
          </div>

          <div className="p27-profile-field">
            <label htmlFor="p27-profile-university">University</label>
            <input
              id="p27-profile-university"
              required
              value={form.university}
              onChange={(event) => update("university", event.target.value)}
            />
          </div>

          <button className="p27-profile-submit" disabled={saving}>
            {saving ? "Saving changes…" : "Save profile changes"}
          </button>
        </form>
      )}
    </DashboardLayout>
  );
}
