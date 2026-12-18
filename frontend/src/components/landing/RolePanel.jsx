import { useState } from "react";
import { Link } from "react-router";
import "./RolePanel.css";

const ROLE_CONTENT = {
  participant: {
    label: "Participant",
    index: "01",
    title: "Find your next challenge.",
    description:
      "Discover public events, register while the window is open, and keep your festival activity in one place.",
    capabilities: ["Browse the event catalogue", "Register for open events", "Update your participant profile"],
    workflow: ["Explore events", "Check the registration window", "Track your registration"],
    destination: "/register",
    action: "Join as participant"
  },
  organizer: {
    label: "Organizer",
    index: "02",
    title: "Run events with control.",
    description:
      "Create event drafts, maintain event details, and manage publication through the organizer workspace.",
    capabilities: ["Create and edit event drafts", "Manage registration windows", "Publish or unpublish events"],
    workflow: ["Prepare an event", "Validate capacity and dates", "Publish when ready"],
    destination: "/login",
    action: "Organizer sign in"
  },
  admin: {
    label: "Admin",
    index: "03",
    title: "Configure the festival.",
    description:
      "Manage festival configuration, the simulated festival clock, and the accounts that operate the event programme.",
    capabilities: ["Configure festival dates", "Advance the official festival clock", "Manage organizer and judge accounts"],
    workflow: ["Set festival details", "Advance festival time", "Review accounts and activity"],
    destination: "/login",
    action: "Admin sign in"
  },
  judge: {
    label: "Judge",
    index: "04",
    title: "Access your assigned role.",
    description:
      "Judge accounts authenticate through the protected portal. Evaluation queues and scoring require judging endpoints that are not currently exposed by the server.",
    capabilities: ["Use server-validated judge access", "View authenticated account identity", "Evaluation tools depend on the judging API"],
    workflow: ["Sign in with a judge account", "Open the protected judge workspace", "Use evaluation tools when enabled by the server"],
    destination: "/login",
    action: "Judge sign in"
  }
};

const ROLES = Object.keys(ROLE_CONTENT);

export default function RolePanel() {
  const [activeRole, setActiveRole] = useState("participant");
  const role = ROLE_CONTENT[activeRole];

  return (
    <section className="p27-roles" aria-labelledby="p27-roles-title">
      <div className="p27-roles__heading">
        <div>
          <span className="p27-roles__eyebrow">ONE FESTIVAL · FOUR WORKSPACES</span>
          <h2 id="p27-roles-title">A workspace for every role.</h2>
        </div>
        <p>Choose a role to see the work it can perform in the P27 portal.</p>
      </div>

      <div className="p27-roles__panel">
        <div className="p27-roles__tabs" role="tablist" aria-label="Festival roles">
          {ROLES.map((key) => (
            <button
              key={key}
              id={`p27-role-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={activeRole === key}
              aria-controls="p27-role-panel"
              className={activeRole === key ? "is-active" : ""}
              onClick={() => setActiveRole(key)}
            >
              <span>{ROLE_CONTENT[key].index}</span>
              {ROLE_CONTENT[key].label}
            </button>
          ))}
        </div>

        <div
          className="p27-roles__content"
          id="p27-role-panel"
          role="tabpanel"
          aria-labelledby={`p27-role-tab-${activeRole}`}
        >
          <div className="p27-roles__main">
            <span className="p27-roles__role-index">ROLE / {role.index}</span>
            <h3>{role.title}</h3>
            <p>{role.description}</p>
            <Link to={role.destination} className="p27-roles__action">
              {role.action} <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <div className="p27-roles__details">
            <div>
              <span className="p27-roles__detail-label">CAPABILITIES</span>
              <ul>
                {role.capabilities.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div>
              <span className="p27-roles__detail-label">WORKFLOW</span>
              <ol>
                {role.workflow.map((item) => <li key={item}>{item}</li>)}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
