function invalid(message) {
  const error = new Error(message);
  error.statusCode = 422;
  error.code = "INVALID_INPUT";
  return error;
}

export function validatePaymentSubmission(req, res, next) {
  const amount = req.body?.amountPaisa;
  const reference = String(req.body?.reference || "").trim();
  if (!Number.isInteger(amount) || amount < 1) return next(invalid("Payment amount must be a positive whole paisa amount."));
  if (!reference || reference.length > 120) return next(invalid("A payment reference between 1 and 120 characters is required."));
  return next();
}

export function validatePaymentDecision(req, res, next) {
  const version = req.body?.expectedVersion;
  if (!Number.isInteger(version) || version < 0) return next(invalid("A valid payment version is required."));
  return next();
}

export function validatePaymentRejection(req, res, next) {
  const version = req.body?.expectedVersion;
  const reason = String(req.body?.rejectionReason || "").trim();
  if (!Number.isInteger(version) || version < 0) return next(invalid("A valid payment version is required."));
  if (!reason || reason.length > 1000) return next(invalid("A non-empty rejection reason is required."));
  return next();
}
