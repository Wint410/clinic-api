
import { Router } from "express";
import * as scheduleController from "../controllers/schedule.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate, validateUuidParams } from "../middleware/validate.js";
import {
  scheduleSchema,
  scheduleUpdateSchema,
  scheduleTemplateSchema,
} from "../validators/schedule.validator.js";

const router = Router();

router.get("/doctor/:doctorId", validateUuidParams("doctorId"), scheduleController.getByDoctor);

router.post(
  "/doctor/:doctorId/template",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("doctorId"),
  validate(scheduleTemplateSchema),
  scheduleController.createTemplate,
);

router.post(
  "/doctor/:doctorId",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("doctorId"),
  validate(scheduleSchema),
  scheduleController.create
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  validate(scheduleUpdateSchema),
  scheduleController.update
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  scheduleController.remove
);

export default router;
