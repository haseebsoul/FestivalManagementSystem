import {Router} from "express";import {authenticate} from "../../middleware/authenticate.js";import {authorize} from "../../middleware/authorize.js";import {cancel} from "../../controllers/task3/cancellationController.js";
const router=Router();router.use(authenticate,authorize("admin"));router.post("/:eventId",cancel);export default router;
