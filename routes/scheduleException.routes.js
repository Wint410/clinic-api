
import { Router } from "express";
import * as exceptionController from "../controllers/scheduleException.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate, validateUuidParams } from "../middleware/validate.js";
import { scheduleExceptionSchema } from "../validators/scheduleException.validator.js";

const router = Router();

router.get("/doctor/:doctorId", validateUuidParams("doctorId"), exceptionController.getByDoctor);

router.post(
  "/doctor/:doctorId",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("doctorId"),
  validate(scheduleExceptionSchema),
  exceptionController.create
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  exceptionController.remove
);

export default router;
