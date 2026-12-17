import { body, validationResult } from "express-validator";

export const profileUpdateRules = [
  body("name")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 }),

  body("university")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 150 })
];

export function validateParticipantRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Invalid profile information.",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg
      }))
    });
  }

  next();
}
