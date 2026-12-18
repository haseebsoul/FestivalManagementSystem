import { useEffect, useState } from "react";
import { apiRequest } from "../../../services/api";
import DashboardLayout from "../../../layouts/dashboard/DashboardLayout";
import { unwrap } from "../../../utils/publicPageUtils";
import "./AdminUsers.css";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "organizer"
  });

  async function loadUsers() {
    setLoading(true);
    setError("");
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (role) params.set("role", role);

    try {
      const response = await apiRequest(`/admin/users?${params.toString()}`);
      const payload = unwrap(response);
      setUsers(Array.isArray(payload) ? payload : (
        payload?.users || payload?.items || payload?.results || []
      ));
    } catch (err) {
      setError(err.message || "User directory could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(loadUsers, 250);
    return () => window.clearTimeout(timer);
  }, [search, role]);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function createUser(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      await apiRequest("/admin/users", {
        method: "POST",
        body: form
      });
      setMessage(`${form.role === "judge" ? "Judge" : "Organizer"} account created.`);
      setForm({ name: "", email: "", password: "", role: "organizer" });
      await loadUsers();
    } catch (err) {
      setError(err.message || "The account could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout>
      <div className="p27-users-heading">
        <span>ADMINISTRATION / ACCOUNTS</span>
        <h1>User directory.</h1>
        <p>Search festival accounts and provision organizer or judge access.</p>
      </div>

      {error && <div className="p27-users-alert" role="alert">{error}</div>}
      {message && <div className="p27-users-success" role="status">{message}</div>}

      <div className="p27-users-layout">
        <section className="p27-users-directory">
          <header>
            <div>
              <span>ACCOUNT REGISTER</span>
              <h2>All users</h2>
            </div>
            <strong>{loading ? "—" : users.length} results</strong>
          </header>

          <div className="p27-users-filters">
            <div>
              <label htmlFor="p27-users-search">Search name or email</label>
              <input
                id="p27-users-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Start typing to search"
              />
            </div>
            <div>
              <label htmlFor="p27-users-role">Account role</label>
              <select
                id="p27-users-role"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="">All roles</option>
                <option value="participant">Participant</option>
                <option value="organizer">Organizer</option>
                <option value="judge">Judge</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          {loading && <p className="p27-users-muted">Loading accounts…</p>}

          {!loading && users.length === 0 && (
            <div className="p27-users-empty">No accounts match this search.</div>
          )}

          {!loading && users.length > 0 && (
            <div className="p27-users-table-scroll">
              <table className="p27-users-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>University</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user._id || user.id || user.email}>
                      <td>{user.name || "—"}</td>
                      <td>{user.email || "—"}</td>
                      <td>
                        <span className={`p27-users-role p27-users-role--${user.role || "unknown"}`}>
                          {user.role || "—"}
                        </span>
                      </td>
                      <td>{user.university || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <form className="p27-users-create" onSubmit={createUser}>
          <span>NEW ACCOUNT</span>
          <h2>Provision a role.</h2>
          <p>Only organizer and judge accounts can be created by this form.</p>

          <label htmlFor="p27-user-name">Full name</label>
          <input
            id="p27-user-name"
            required
            value={form.name}
            onChange={(event) => update("name", event.target.value)}
          />

          <label htmlFor="p27-user-email">Email address</label>
          <input
            id="p27-user-email"
            type="email"
            required
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
          />

          <label htmlFor="p27-user-password">Temporary password</label>
          <input
            id="p27-user-password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            value={form.password}
            onChange={(event) => update("password", event.target.value)}
          />

          <label htmlFor="p27-user-role">Account role</label>
          <select
            id="p27-user-role"
            value={form.role}
            onChange={(event) => update("role", event.target.value)}
          >
            <option value="organizer">Organizer</option>
            <option value="judge">Judge</option>
          </select>

          <button disabled={saving}>
            {saving ? "Creating account…" : "Create account"}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
