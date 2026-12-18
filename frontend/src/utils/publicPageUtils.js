export function unwrap(payload) {
  return payload?.data ?? payload;
}

export function formatDate(value) {
  if (!value) return "Not configured";

  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi"
  });
}

export function destination(role) {
  return {
    participant: "/participant/dashboard",
    organizer: "/organizer/dashboard",
    admin: "/admin/dashboard",
    judge: "/judge"
  }[role] || "/";
}
