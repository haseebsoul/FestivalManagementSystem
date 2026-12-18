import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import PublicLayout from "../../layouts/public/PublicLayout";
import { destination } from "../../utils/publicPageUtils";
import "./Login.css";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const user = await login({ email, password });
      navigate(destination(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicLayout>
      <main className="auth-page">
        <form className="auth-panel" onSubmit={submit}>
          <span className="eyebrow">WELCOME BACK</span>
          <h1>Sign In</h1>
          <p>Access your festival workspace.</p>
          {error && <div className="notice notice-error">{error}</div>}

          <label htmlFor="login-email">Email address</label>
          <input id="login-email" type="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" />

          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />

          <button className="button button-primary full-button" disabled={submitting}>
            {submitting ? "Signing In..." : "Sign In"}
          </button>

          <p className="auth-footnote">
            New to the festival? <Link to="/register">Create a participant account</Link>
          </p>
        </form>
      </main>
    </PublicLayout>
  );
}
