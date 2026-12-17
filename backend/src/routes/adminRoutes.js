import { Router } from "express";

import {
  dashboard,
  listUsers,
  createUser
} from "../controllers/adminController.js";

import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

import {
  createManagedUserRules,
  validateAdminRequest
} from "../validators/adminValidators.js";

const router = Router();

router.use(authenticate, authorize("admin"));

router.get("/dashboard", dashboard);
router.get("/users", listUsers);

router.post(
  "/users",
  createManagedUserRules,
  validateAdminRequest,
  createUser
);

export default router;
