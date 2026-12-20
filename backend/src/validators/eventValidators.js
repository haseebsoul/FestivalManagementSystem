import { body, validationResult } from "express-validator";

const imageUrlRule = () =>
  body("imageUrl")
    .optional({ values: "null" })
    .isString()
    .trim()
    .isLength({ max: 2048 })
    .custom((value) => value === "" || /^https:\/\/[^\s]+$/i.test(value) || /^\/(?!\/)[^\s]*$/.test(value))
    .withMessage("Event image must be an https URL or a site-relative path.");

export const createEventRules = [
  body("code")
    .isString()
    .trim()
    .matches(/^[A-Za-z0-9]{1,30}$/)
    .withMessage("Event code must contain only English letters and digits."),

  body("title")
    .isString()
    .trim()
    .isLength({ min: 1, max: 150 })
    .withMessage("Title must contain 1 to 150 characters."),

  body("description")
    .isString()
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage("Description must contain 1 to 5000 characters."),

  body("format")
    .isIn(["Workshop", "Competition"])
    .withMessage("Format must be Workshop or Competition."),

  body("capacity")
    .isInt({ min: 1, max: 24 })
    .withMessage("Capacity must be an integer from 1 to 24."),

  body("fee")
    .isInt({ min: 0, max: 6000 })
    .withMessage("Fee must be an integer from 0 to 6000."),

  body("openingAt")
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .withMessage("Opening time must use YYYY-MM-DDTHH:mm."),

  body("closingAt")
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .withMessage("Closing time must use YYYY-MM-DDTHH:mm."),

  imageUrlRule()
];

export const updateEventRules = [
  body("title")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 150 }),

  body("description")
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 5000 }),

  body("format")
    .optional()
    .isIn(["Workshop", "Competition"]),

  body("capacity")
    .optional()
    .isInt({ min: 1, max: 24 }),

  body("fee")
    .optional()
    .isInt({ min: 0, max: 6000 }),

  body("openingAt")
    .optional()
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),

  body("closingAt")
    .optional()
    .isString()
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),

  imageUrlRule()
];

export function validateEventRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Invalid event information.",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg
      }))
    });
  }

  next();
}