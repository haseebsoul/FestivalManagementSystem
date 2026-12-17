import crypto from "node:crypto";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const suppliedToken = req.get("X-CSRF-Token");
  const storedToken = req.session?.csrfToken;

  if (
    typeof suppliedToken !== "string" ||
    typeof storedToken !== "string"
  ) {
    return res.status(403).json({
      success: false,
      message: "CSRF token missing or invalid. Refresh your security token."
    });
  }

  const supplied = Buffer.from(suppliedToken);
  const stored = Buffer.from(storedToken);

  if (
    supplied.length !== stored.length ||
    !crypto.timingSafeEqual(supplied, stored)
  ) {
    return res.status(403).json({
      success: false,
      message: "CSRF token invalid. Refresh your security token."
    });
  }

  next();
}

export function createCsrfToken() {
  return crypto.randomBytes(32).toString("hex");
}