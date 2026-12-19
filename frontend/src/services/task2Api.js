import { apiRequest } from "./api";

const participant = "/participant/task2";
const organizer = "/organizer/task2";

function request(path, options = {}) {
  return apiRequest(path, options);
}

function json(method, body, headers = {}) {
  return { method, body, headers };
}

export const getTask2Overview = (options = {}) =>
  request(participant + "/overview", options);

export const getParticipantAvailability = (eventCode, options = {}) =>
  request(participant + "/events/" + encodeURIComponent(eventCode) + "/availability", options);

export const getParticipantEntries = (options = {}) =>
  request(participant + "/entries", options);

export const getParticipantAllowance = (options = {}) =>
  request(participant + "/allowance", options);

export const submitParticipantEntry = (eventCode, body = {}, idempotencyKey, options = {}) =>
  request(
    participant + "/events/" + encodeURIComponent(eventCode) + "/entries",
    json("POST", body, idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {})
  );

export const withdrawParticipantEntry = (entryId, reason, options = {}) =>
  request(participant + "/entries/" + encodeURIComponent(entryId) + "/withdraw", json("POST", { reason }));

export const getParticipantTeams = (options = {}) =>
  request(participant + "/teams", options);

export const getParticipantTeam = (teamId, options = {}) =>
  request(participant + "/teams/" + encodeURIComponent(teamId), options);

export const createParticipantTeam = (body, options = {}) =>
  request(participant + "/teams", json("POST", body));

export const leaveParticipantTeam = (teamId, options = {}) =>
  request(participant + "/teams/" + encodeURIComponent(teamId) + "/leave", json("POST", {}));

export const transferTeamCaptain = (teamId, newCaptainId, options = {}) =>
  request(participant + "/teams/" + encodeURIComponent(teamId) + "/captain", json("PATCH", { newCaptainId }));

export const createTeamInvitation = (teamId, email, options = {}) =>
  request(
    participant + "/teams/" + encodeURIComponent(teamId) + "/invitations",
    json("POST", { email })
  );

export const getParticipantInvitations = (direction = "all", options = {}) =>
  request(participant + "/invitations?direction=" + encodeURIComponent(direction), options);

export const revokeParticipantInvitation = (invitationId, options = {}) =>
  request(participant + "/invitations/" + encodeURIComponent(invitationId), json("DELETE"));

export const acceptParticipantInvitation = (token, options = {}) =>
  request(participant + "/invitations/" + encodeURIComponent(token) + "/accept", json("POST", {}));

export const declineParticipantInvitation = (token, options = {}) =>
  request(participant + "/invitations/" + encodeURIComponent(token) + "/decline", json("POST", {}));

export const getParticipantNotifications = ({ page = 1, limit = 20, unreadOnly = false, ...options } = {}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    unreadOnly: String(Boolean(unreadOnly))
  });
  return request(participant + "/notifications?" + params.toString(), options);
};

export const markParticipantNotificationRead = (notificationId, options = {}) =>
  request(
    participant + "/notifications/" + encodeURIComponent(notificationId) + "/read",
    json("PATCH", {})
  );

export const markAllParticipantNotificationsRead = (options = {}) =>
  request(participant + "/notifications/read-all", json("PATCH", {}));

export const getOrganizerEventEntries = (eventCode, options = {}) =>
  request(organizer + "/events/" + encodeURIComponent(eventCode) + "/entries", options);

export const withdrawOrganizerEventEntry = (eventCode, entryId, reason, options = {}) =>
  request(
    organizer + "/events/" + encodeURIComponent(eventCode) +
      "/entries/" + encodeURIComponent(entryId) + "/withdraw",
    json("POST", { reason })
  );

export function unwrapTask2(payload) {
  return payload?.data ?? payload;
}

export function isTask2Offline(error) {
  return (typeof navigator !== "undefined" && navigator.onLine === false) ||
    error instanceof TypeError || error?.name === "NetworkError";
}

export function describeTask2Conflict(error, fallback = "The request was rejected by the festival service.") {
  const message = String(error?.message || fallback);
  const lower = message.toLowerCase();

  if (error?.status === 403) return { title: "Access not permitted", message };
  if (error?.status === 422) return { title: "Check the information", message };
  if (error?.status === 409) {
    if (lower.includes("captain") && lower.includes("transfer")) {
      return { title: "Captaincy must be transferred first", message };
    }
    if (lower.includes("locked") || lower.includes("roster")) {
      return { title: "The team roster is locked", message };
    }
    if (lower.includes("no longer outstanding") || lower.includes("already used")) {
      return { title: "This invitation is no longer active", message };
    }
    if (lower.includes("already belong") || lower.includes("already has a place") ||
        lower.includes("duplicate active") || lower.includes("already registered")) {
      return { title: "An existing team or entry conflicts with this request", message };
    }
    if (lower.includes("allowance") || lower.includes("five confirmed")) {
      return { title: "Confirmed-entry allowance reached", message };
    }
    if (lower.includes("registration") || lower.includes("open")) {
      return { title: "Registration is not open", message };
    }
    if (lower.includes("invitation")) {
      return { title: "Invitation conflict", message };
    }
    return { title: "This action conflicts with the current festival state", message };
  }
  return { title: "The request could not be completed", message };
}
