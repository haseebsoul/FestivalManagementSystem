import { body, validationResult } from "express-validator";

export const registrationRules = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must contain between 2 and 100 characters."),

  body("email")
    .trim()
    .isEmail()
    .withMessage("Enter a valid email address.")
    .isLength({ max: 254 })
    .withMessage("Email address is too long."),

  body("password")
    .isString()
    .isLength({ min: 10, max: 128 })
    .withMessage("Password must contain between 10 and 128 characters.")
    .matches(/[A-Za-z]/)
    .withMessage("Password must contain at least one letter.")
    .matches(/[0-9]/)
    .withMessage("Password must contain at least one number."),

  body("university")
    .trim()
    .isLength({ min: 2, max: 150 })
    .withMessage("University is required."),

  body("academicDivision")
    .isIn(["A", "B", "C"])
    .withMessage("Academic division must be A, B or C.")
];

export const loginRules = [
  body("email")
    .trim()
    .isEmail()
    .withMessage("Enter a valid email address."),

  body("password")
    .isString()
    .notEmpty()
    .withMessage("Password is required.")
];

export function validateRequest(req, res, next) {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: "Please correct the submitted information.",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg
      }))
    });
  }

  next();
}