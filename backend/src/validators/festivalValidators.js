import { body, validationResult } from "express-validator";

export const festivalConfigurationRules = [
  body("title")
    .isString()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage("Festival title is required."),

  body("firstFestivalDate")
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage("First festival date must use YYYY-MM-DD."),

  body("initialClock")
    .optional()
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .withMessage("Initial clock must use YYYY-MM-DDTHH:mm.")
];

export const clockAdvanceRules = [
  body("newClock")
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .withMessage("New clock must use YYYY-MM-DDTHH:mm.")
];

export function validateFestivalRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Invalid festival information.",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg
      }))
    });
  }

  next();
}