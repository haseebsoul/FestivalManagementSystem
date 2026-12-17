import { body, validationResult } from "express-validator";

export const createManagedUserRules = [
  body("name")
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage("Name must contain 1 to 100 characters."),

  body("email")
    .isEmail()
    .normalizeEmail()
    .withMessage("Enter a valid email address."),

  body("password")
    .isString()
    .isLength({ min: 10, max: 128 })
    .matches(/[A-Za-z]/)
    .matches(/[0-9]/)
    .withMessage("Password must be 10 to 128 characters and contain letters and numbers."),

  body("role")
    .isIn(["organizer", "judge"])
    .withMessage("Role must be organizer or judge.")
];

export function validateAdminRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Invalid user information.",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg
      }))
    });
  }

  next();
}
