import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import PublicLayout from "../../layouts/public/PublicLayout";
import { destination } from "../../utils/publicPageUtils";
import "./Login.css";

const ROLE_OPTIONS = [
  { value: "participant", label: "Participant", path: "/participant/dashboard" },
  { value: "organizer", label: "Organizer", path: "/organizer/dashboard" },
  { value: "admin", label: "Admin", path: "/admin/dashboard" }
];

export default function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedRole, setSelectedRole] = useState("participant");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [authenticatedRole, setAuthenticatedRole] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const registrationMessage = location.state?.message;

  async function submit(event) {
    event.preventDefault();
    setError("");
    setAuthenticatedRole("");
    setSubmitting(true);

    try {
      const authenticatedUser = await login({ email, password });
      const actualRole = authenticatedUser?.role;

      if (!actualRole) {
        setError("The server authenticated this account but did not return a role.");
        return;
      }

      if (actualRole !== selectedRole) {
        setAuthenticatedRole(actualRole);
        setError(
          `This account is registered as ${actualRole}. Your selected entry is ${selectedRole}; access is determined by the authenticated server account.`
        );
        return;
      }

      navigate(destination(actualRole), { replace: true });
    } catch (err) {
      setError(err.message || "Sign in could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  function continueToVerifiedWorkspace() {
    if (authenticatedRole) {
      navigate(destination(authenticatedRole), { replace: true });
    }
  }

  return (
    <PublicLayout>
      <main className="p27-auth-page">
        <section className="p27-auth-panel">
          <div className="p27-auth-form-side">
            <Link to="/" className="p27-auth-back">← Back to TECHFEST</Link>

            <span className="p27-auth-eyebrow">P27 / SECURE ACCESS</span>
            <h1>Enter your workspace.</h1>
            <p className="p27-auth-intro">
              Sign in with the account issued for your role in the festival.
            </p>

            {registrationMessage && (
              <div className="p27-auth-success" role="status">
                {registrationMessage}
              </div>
            )}

            {error && (
              <div className="p27-auth-error" role="alert">
                {error}
              </div>
            )}

            <div className="p27-auth-role-select">
              <span className="p27-auth-label">SELECT YOUR ENTRY</span>
              <div className="p27-auth-role-buttons" role="group" aria-label="Role entry">
                {ROLE_OPTIONS.map((role) => (
                  <button
                    key={role.value}
                    type="button"
                    className={selectedRole === role.value ? "is-active" : ""}
                    aria-pressed={selectedRole === role.value}
                    onClick={() => {
                      setSelectedRole(role.value);
                      setError("");
                      setAuthenticatedRole("");
                    }}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
            </div>

            {user && authenticatedRole && (
              <button
                type="button"
                className="p27-auth-verified-workspace"
                onClick={() => navigate(destination(user.role), { replace: true })}
              >
                Continue to your authenticated {user.role} workspace
              </button>
            )}

            <form className="p27-auth-form" onSubmit={submit}>
              <label htmlFor="p27-login-email">Email address</label>
              <input
                id="p27-login-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@university.edu"
              />

              <label htmlFor="p27-login-password">Password</label>
              <div className="p27-auth-password">
                <input
                  id="p27-login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <button className="p27-auth-submit" disabled={submitting}>
                {submitting ? "Authenticating…" : `Continue as ${ROLE_OPTIONS.find((role) => role.value === selectedRole)?.label}`}
                <span aria-hidden="true">↗</span>
              </button>
            </form>

            <p className="p27-auth-footnote">
              New participant? <Link to="/register">Create an account</Link>
            </p>
          </div>

          <aside className="p27-auth-visual" aria-label="TECHFEST editorial artwork">
            <div className="p27-auth-visual__top">
              <span>TECHFEST '26</span>
              <span>PORTAL / 001</span>
            </div>
            <div className="p27-auth-visual__composition">
              <div className="p27-auth-visual__frame" />
              <div className="p27-auth-visual__shape" />
              <div className="p27-auth-visual__line" />
              <span className="p27-auth-visual__symbol">P27</span>
            </div>
            <div className="p27-auth-visual__caption">
              <strong>One festival.</strong>
              <span>Four verified workspaces.</span>
            </div>
          </aside>
        </section>
      </main>
    </PublicLayout>
  );
}
