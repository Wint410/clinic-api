import { Router } from "express";
import * as adminController from "../controllers/admin.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { patientSchema } from "../validators/admin.validator.js";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.get("/patients", adminController.getPatients);
router.post(
  "/patients",
  validate(patientSchema),
  adminController.createPatient,
);
router.get("/appointments", adminController.getAppointments);

export default router;
