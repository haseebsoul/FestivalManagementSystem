import { apiRequest } from "./api";

export const getJudgeEvaluationQueue = (options = {}) =>
  apiRequest("/task3/evaluations/my", options);
export const saveJudgeEvaluationDraft = (entryId, body, idempotencyKey) =>
  apiRequest("/task3/evaluations/entries/" + encodeURIComponent(entryId) + "/draft", {
    method: "PUT", body, headers: { "Idempotency-Key": idempotencyKey }
  });
export const submitJudgeEvaluation = (entryId, body, idempotencyKey) =>
  apiRequest("/task3/evaluations/entries/" + encodeURIComponent(entryId) + "/submit", {
    method: "POST", body, headers: { "Idempotency-Key": idempotencyKey }
  });
export const getOrganizerPublicationPreview = (eventId, options = {}) =>
  apiRequest("/task3/evaluations/events/" + encodeURIComponent(eventId) + "/preview", options);
export const publishOrganizerResults = (eventId, idempotencyKey) =>
  apiRequest("/task3/evaluations/events/" + encodeURIComponent(eventId) + "/publish", {
    method: "POST", body: {}, headers: { "Idempotency-Key": idempotencyKey }
  });
export const getPublicCompetitionResults = (eventCode, options = {}) => {
  const { version, ...rest } = options;
  const query = version ? "?version=" + encodeURIComponent(version) : "";
  return apiRequest("/task3/evaluations/public/" + encodeURIComponent(eventCode) + query, rest);
};
