import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import PublicLayout from "../../layouts/public/PublicLayout";
import "./Registration.css";

const INITIAL_FORM = {
  name: "",
  email: "",
  password: "",
  university: "",
  academicDivision: "A"
};

export default function RegistrationPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await register(form);
      navigate("/login", {
        replace: true,
        state: {
          message: "Your participant account has been created. Sign in to continue."
        }
      });
    } catch (err) {
      setError(err.message || "Registration could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <main className="p27-register-page">
        <section className="p27-register-panel">
          <aside className="p27-register-visual" aria-label="TECHFEST participant registration artwork">
            <div className="p27-register-visual__top">
              <span>TECHFEST '26</span>
              <span>PARTICIPANT / 002</span>
            </div>
            <div className="p27-register-visual__art">
              <span className="p27-register-visual__ring" />
              <span className="p27-register-visual__ring p27-register-visual__ring--inner" />
              <strong>JOIN<br />P27</strong>
            </div>
            <div className="p27-register-visual__caption">
              <strong>Your festival starts here.</strong>
              <span>ONE ACCOUNT / PUBLIC PARTICIPANT ACCESS</span>
            </div>
          </aside>

          <div className="p27-register-form-side">
            <Link to="/" className="p27-register-back">← Back to TECHFEST</Link>
            <span className="p27-register-eyebrow">PARTICIPANT ACCOUNT / REGISTRATION</span>
            <h1>Be part of it.</h1>
            <p className="p27-register-intro">
              Create your participant account to browse events and register
              during the official registration windows.
            </p>

            {error && (
              <div className="p27-register-error" role="alert">
                {error}
              </div>
            )}

            <form className="p27-register-form" onSubmit={submit}>
              <label htmlFor="p27-register-name">Full name</label>
              <input
                id="p27-register-name"
                type="text"
                autoComplete="name"
                required
                maxLength={120}
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
              />

              <label htmlFor="p27-register-email">Email address</label>
              <input
                id="p27-register-email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
              />

              <label htmlFor="p27-register-password">Password</label>
              <div className="p27-register-password">
                <input
                  id="p27-register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={10}
                  value={form.password}
                  onChange={(event) => update("password", event.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <label htmlFor="p27-register-university">University</label>
              <input
                id="p27-register-university"
                type="text"
                autoComplete="organization"
                required
                value={form.university}
                onChange={(event) => update("university", event.target.value)}
              />

              <label htmlFor="p27-register-division">Academic division</label>
              <select
                id="p27-register-division"
                value={form.academicDivision}
                onChange={(event) => update("academicDivision", event.target.value)}
              >
                <option value="A">Division A</option>
                <option value="B">Division B</option>
                <option value="C">Division C</option>
              </select>

              <button className="p27-register-submit" disabled={submitting}>
                {submitting ? "Creating account…" : "Create participant account"}
                <span aria-hidden="true">↗</span>
              </button>
            </form>

            <p className="p27-register-footnote">
              Already have an account? <Link to="/login">Sign in</Link>
            </p>
          </div>
        </section>
      </main>
    </PublicLayout>
  );
}
