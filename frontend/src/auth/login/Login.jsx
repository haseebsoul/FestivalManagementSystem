import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import { destination } from "../../utils/publicPageUtils";
import AuthFrame from "../../components/ui/AuthFrame";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import "./Login.css";

const ROLE_OPTIONS = [
  { value: "participant", label: "Participant" },
  { value: "organizer", label: "Organizer" },
  { value: "admin", label: "Admin" }
];

const INTERNAL_ORIGIN = "https://festival.invalid";
const UNSAFE_URL_CHARACTERS = /[\\\u0000-\u001f\u007f]/;

function normalizeInternalPath(pathname, search = "", hash = "") {
  try {
    const parsed = new URL(
      `${pathname}${search}${hash}`,
      INTERNAL_ORIGIN
    );

    if (
      parsed.origin !== INTERNAL_ORIGIN ||
      parsed.pathname.startsWith("//")
    ) {
      return null;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/**
 * Accepts both legacy string paths and React Router location objects.
 * Only root-relative internal paths are eligible for post-login navigation.
 */
export function safeReturnPath(value) {
  if (typeof value === "string") {
    if (
      !value.startsWith("/") ||
      value.startsWith("//") ||
      UNSAFE_URL_CHARACTERS.test(value)
    ) {
      return null;
    }

    return normalizeInternalPath(value);
  }

  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const {
    pathname,
    search = "",
    hash = ""
  } = value;

  if (
    typeof pathname !== "string" ||
    !pathname.startsWith("/") ||
    pathname.startsWith("//") ||
    /[\\?#\u0000-\u001f\u007f]/.test(pathname)
  ) {
    return null;
  }

  if (
    typeof search !== "string" ||
    (search !== "" && (!search.startsWith("?") || search.includes("#"))) ||
    UNSAFE_URL_CHARACTERS.test(search)
  ) {
    return null;
  }

  if (
    typeof hash !== "string" ||
    (hash !== "" && !hash.startsWith("#")) ||
    UNSAFE_URL_CHARACTERS.test(hash)
  ) {
    return null;
  }

  return normalizeInternalPath(pathname, search, hash);
}

export default function LoginPage() {
  const { login, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initialRole = useMemo(() => {
    const requested = new URLSearchParams(location.search).get("role");

    return ROLE_OPTIONS.some(role => role.value === requested)
      ? requested
      : "participant";
  }, [location.search]);

  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const authenticatedUser = await login({
        email: email.trim(),
        password
      });

      const actualRole = String(
        authenticatedUser?.role || ""
      ).toLowerCase();

      if (!actualRole) {
        setError(
          "The server did not return an account role. Access cannot be determined."
        );
        return;
      }

      const returnPath = safeReturnPath(location.state?.from);
      const intendedPath = destination(selectedRole);
      const actualPath = destination(actualRole);

      const nextPath =
        returnPath ||
        (actualPath === intendedPath ? intendedPath : actualPath);

      navigate(nextPath, { replace: true });
    } catch (requestError) {
      setError(requestError.message || "Sign in could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthFrame mode="login">
      <Link to="/" className="fms-auth-back">
        <Icon name="arrow" size={15} />
        Back to festival home
      </Link>

      <span className="fms-auth-eyebrow fms-mono">
        P27 / SECURE ACCESS
      </span>

      <h1 className="fms-display fms-auth-title">
        WELCOME BACK.
      </h1>

      <p className="fms-auth-intro">
        Sign in with the email and password attached to your festival account.
      </p>

      {location.state?.message && (
        <div
          className="fms-auth-notice fms-auth-notice--success"
          role="status"
        >
          <Icon name="check" size={17} />
          {location.state.message}
        </div>
      )}

      {new URLSearchParams(location.search).get("role") === "judge" && (
        <div className="fms-auth-role-note" role="note">
          Judge access is assigned by the festival administrator. Your
          authenticated account role determines the workspace you can open.
        </div>
      )}

      {error && (
        <div
          className="fms-auth-notice fms-auth-notice--error"
          role="alert"
        >
          <Icon name="warning" size={17} />
          {error}
        </div>
      )}

      <div className="fms-auth-role-picker">
        <span className="fms-mono">INTENDED WORKSPACE</span>

        <div role="group" aria-label="Choose an intended workspace">
          {ROLE_OPTIONS.map(role => (
            <button
              key={role.value}
              type="button"
              className={selectedRole === role.value ? "is-active" : ""}
              aria-pressed={selectedRole === role.value}
              onClick={() => setSelectedRole(role.value)}
            >
              {role.label}
            </button>
          ))}
        </div>

        <small>
          This selection is navigation intent only. Your server-assigned role
          determines access.
        </small>
      </div>

      <form className="fms-auth-form" onSubmit={submit}>
        <div className="fms-auth-field">
          <label htmlFor="fms-login-email">Email address</label>
          <input
            id="fms-login-email"
            type="email"
            name="email"
            autoComplete="username"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            placeholder="you@university.edu"
          />
        </div>

        <div className="fms-auth-field">
          <label htmlFor="fms-login-password">Password</label>

          <div className="fms-auth-password">
            <input
              id="fms-login-password"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Enter your password"
            />

            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(value => !value)}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          block
          size="lg"
          loading={submitting || authLoading}
          disabled={authLoading}
        >
          Log in
        </Button>
      </form>

      <p className="fms-auth-footnote">
        New to the festival? <Link to="/register">Create a participant account</Link>
      </p>
    </AuthFrame>
  );
}