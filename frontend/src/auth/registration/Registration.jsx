import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import PublicLayout from "../../layouts/public/PublicLayout";
import "./Registration.css";

export default function RegistrationPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    university: "",
    academicDivision: "A"
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await register(form);
      navigate("/login", {
        replace: true,
        state: { message: "Your participant account has been created. Sign in to continue." }
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <main className="auth-page">
        <form className="auth-panel register-panel" onSubmit={submit}>
          <span className="eyebrow">JOIN THE FESTIVAL</span>
          <h1>Register</h1>
          <p>Create your participant account.</p>
          {error && <div className="notice notice-error">{error}</div>}

          <label htmlFor="register-name">Full name</label>
          <input id="register-name" required value={form.name}
            onChange={(e) => update("name", e.target.value)} />

          <label htmlFor="register-email">Email address</label>
          <input id="register-email" type="email" required value={form.email}
            onChange={(e) => update("email", e.target.value)} />

          <label htmlFor="register-password">Password</label>
          <input id="register-password" type="password" required minLength={10}
            autoComplete="new-password" value={form.password}
            onChange={(e) => update("password", e.target.value)} />

          <label htmlFor="register-university">University</label>
          <input id="register-university" required value={form.university}
            onChange={(e) => update("university", e.target.value)} />

          <label htmlFor="register-division">Academic division</label>
          <select id="register-division" value={form.academicDivision}
            onChange={(e) => update("academicDivision", e.target.value)}>
            <option value="A">Division A</option>
            <option value="B">Division B</option>
            <option value="C">Division C</option>
          </select>

          <button className="button button-primary full-button" disabled={submitting}>
            {submitting ? "Creating Account..." : "Register"}
          </button>

          <p className="auth-footnote">
            Already registered? <Link to="/login">Sign In</Link>
          </p>
        </form>
      </main>
    </PublicLayout>
  );
}
