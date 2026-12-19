export function isOfflineError(error) {
  return (typeof navigator !== "undefined" && navigator.onLine === false) ||
    error instanceof TypeError || error?.name === "NetworkError";
}

export function getId(value) {
  if (value === null || value === undefined) return "";
  return String(value._id ?? value.id ?? value);
}

export function getUserId(user) {
  return getId(user?._id ?? user?.id);
}

export function statusLabel(value) {
  const labels = {
    confirmed: "Confirmed",
    waiting: "Waiting list",
    queued: "Waiting list",
    withdrawn: "Withdrawn",
    expired: "Expired",
    pending: "Pending",
    accepted: "Accepted",
    declined: "Declined",
    revoked: "Revoked",
    registered: "Registered",
    settled: "Settled"
  };
  const key = String(value || "").toLowerCase();
  return labels[key] || (value ? String(value) : "Status unavailable");
}

export function invitationConflictMessage(error) {
  const message = String(error?.message || "").toLowerCase();
  if (error?.status === 403) return "This invitation belongs to a different participant account.";
  if (message.includes("no longer outstanding")) {
    return "This invitation has already been used, revoked or expired. Its exact final state is available only in invitation history.";
  }
  if (message.includes("another team") || message.includes("already has a place") ||
      message.includes("team membership")) {
    return "You are already registered, entered or assigned to another team for this Competition.";
  }
  if (message.includes("registration")) return "The Competition registration window has closed or is not yet open.";
  return error?.message || "The invitation could not be processed.";
}
