import { Router } from "express";

import {
  getCsrfToken,
  getCurrentUser,
  login,
  logout,
  register
} from "../controllers/authController.js";

import { authenticate } from "../middleware/authenticate.js";
import {
  loginLimiter,
  registrationLimiter
} from "../middleware/rateLimiter.js";

import {
  loginRules,
  registrationRules,
  validateRequest
} from "../validators/authValidators.js";

const router = Router();

router.get("/csrf-token", getCsrfToken);

router.post(
  "/register",
  registrationLimiter,
  registrationRules,
  validateRequest,
  register
);

router.post(
  "/login",
  loginLimiter,
  loginRules,
  validateRequest,
  login
);

router.post("/logout", authenticate, logout);

router.get("/me", authenticate, getCurrentUser);

export default router;