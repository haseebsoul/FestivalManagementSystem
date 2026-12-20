import { createHash } from "node:crypto";
import IdempotencyKey from "../../models/IdempotencyKey.js";

function httpError(message, statusCode, code) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

export function hashIdempotencyRequest(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function validateClientKey(value) {
  const key = String(value || "").trim();
  if (!key || key.length > 128 || /\s/.test(key)) throw httpError("A valid Idempotency-Key header is required.", 422, "IDEMPOTENCY_KEY_REQUIRED");
  return key;
}

export async function runIdempotent({
  session, operationType, scope, actorId, clientKey, request, execute
}) {
  if (!session) throw new TypeError("An active transaction session is required.");
  const key = validateClientKey(clientKey);
  const requestHash = hashIdempotencyRequest(request);
  const identity = { operationType, scope, actorId, clientKey: key };
  const prior = await IdempotencyKey.findOne({ actorId, clientKey: key }).session(session).lean();

  if (prior) {
    if (prior.operationType !== operationType || prior.scope !== scope || prior.requestHash !== requestHash) {
      throw httpError("This idempotency key was already used for a different request or operation.", 409, "IDEMPOTENCY_KEY_REUSED");
    }
    return { ...prior.response, idempotentReplay: true };
  }

  const response = await execute();
  try {
    await IdempotencyKey.create([{ ...identity, requestHash, response }], { session });
  } catch (error) {
    if (error?.code === 11000) {
      throw httpError("This idempotency key was concurrently used for a different request or operation.", 409, "IDEMPOTENCY_KEY_REUSED");
    }
    throw error;
  }
  return { ...response, idempotentReplay: false };
}
