export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
        error: { code: "UNAUTHENTICATED", message: "Authentication required.", details: null }
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not permitted to perform this action.",
        error: { code: "FORBIDDEN", message: "You are not permitted to perform this action.", details: null }
      });
    }

    next();
  };
}