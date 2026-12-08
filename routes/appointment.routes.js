import { Router } from "express";
import * as appointmentController from "../controllers/appointment.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate, validateUuidParams } from "../middleware/validate.js";
import {
  appointmentSchema,
  appointmentStatusSchema,
  appointmentRescheduleSchema,
  appointmentUpdateSchema,
} from "../validators/appointment.validator.js";

const router = Router();

router.get("/available", appointmentController.getAvailableSlots);
router.get("/available-range", appointmentController.getAvailableSlotsRange);

router.get("/trash", requireAuth, requireRole("ADMIN"), appointmentController.getTrash);
router.get("/my", requireAuth, requireRole("USER"), appointmentController.getMyAppointments);
router.get("/doctor", requireAuth, requireRole("DOCTOR"), appointmentController.getDoctorAppointments);

router.post("/", requireAuth, requireRole("USER"), validate(appointmentSchema), appointmentController.create);

router.patch("/:id/cancel", requireAuth, requireRole("USER"), validateUuidParams("id"), appointmentController.cancel);
router.patch(
  "/:id/reschedule",
  requireAuth,
  requireRole("USER"),
  validateUuidParams("id"),
  validate(appointmentRescheduleSchema),
  appointmentController.reschedule,
);
router.patch(
  "/:id/status",
  requireAuth,
  requireRole("DOCTOR", "ADMIN"),
  validateUuidParams("id"),
  validate(appointmentStatusSchema),
  appointmentController.updateStatus,
);

router.patch("/:id/trash", requireAuth, requireRole("ADMIN"), validateUuidParams("id"), appointmentController.moveToTrash);
router.patch("/:id/restore", requireAuth, requireRole("ADMIN"), validateUuidParams("id"), appointmentController.restore);
router.delete("/:id/permanent", requireAuth, requireRole("ADMIN"), validateUuidParams("id"), appointmentController.permanentlyDelete);

// Полный CRUD административной сущности Appointment.
router.get("/:id", requireAuth, requireRole("ADMIN"), validateUuidParams("id"), appointmentController.getById);
router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  validate(appointmentUpdateSchema),
  appointmentController.update,
);
router.delete("/:id", requireAuth, requireRole("ADMIN"), validateUuidParams("id"), appointmentController.moveToTrash);

export default router;
