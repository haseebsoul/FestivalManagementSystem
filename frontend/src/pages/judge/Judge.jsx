import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";
import DashboardLayout from "../../layouts/dashboard/DashboardLayout";
import { unwrap } from "../../utils/publicPageUtils";
import "./Judge.css";

export default function Judge() {
  const [identity, setIdentity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/judge/me")
      .then((response) => {
        if (!active) return;
        const payload = unwrap(response);
        setIdentity(payload?.user || payload);
      })
      .catch((err) => {
        if (active) setError(err.message || "Judge identity could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <DashboardLayout>
      <div className="p27-judge-heading">
        <span>JUDGE / VERIFIED ACCESS</span>
        <h1>Judge workspace.</h1>
        <p>Your account identity is verified by the protected festival API.</p>
      </div>

      {error && <div className="p27-judge-alert" role="alert">{error}</div>}
      {loading && <p className="p27-judge-muted">Verifying judge identity…</p>}

      {!loading && identity && (
        <section className="p27-judge-identity">
          <div className="p27-judge-avatar">
            {(identity.name || "J").trim().charAt(0).toUpperCase()}
          </div>
          <span>AUTHENTICATED ACCOUNT</span>
          <h2>{identity.name || "Judge"}</h2>
          <p>{identity.email || "Email unavailable"}</p>
          <strong>JUDGE</strong>
        </section>
      )}

      <section className="p27-judge-queue">
        <div>
          <span>ASSESSMENT / QUEUE</span>
          <h2>Evaluation tools are not enabled.</h2>
        </div>
        <p>
          The current server exposes the authenticated judge identity endpoint
          (<code>/judge/me</code>) only. It does not provide an evaluation queue,
          submission retrieval, score submission, or judging-status endpoint.
          This workspace therefore does not display sample submissions or accept
          scores that the server cannot persist.
        </p>
      </section>
    </DashboardLayout>
  );
}
