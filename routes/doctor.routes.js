import { Router } from "express";
import * as doctorController from "../controllers/doctor.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate, validateUuidParams } from "../middleware/validate.js";
import { uploadDoctorPhoto } from "../middleware/uploadDoctorPhoto.js";
import {
  doctorSchema,
  doctorUpdateSchema,
} from "../validators/doctor.validator.js";

const router = Router();

router.get(
  "/admin",
  requireAuth,
  requireRole("ADMIN"),
  doctorController.getAllForAdmin,
);

router.get("/", doctorController.getAll);
router.get("/:id", validateUuidParams("id"), doctorController.getById);

router.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  uploadDoctorPhoto.single("photo"),
  validate(doctorSchema),
  doctorController.create,
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  uploadDoctorPhoto.single("photo"),
  validate(doctorUpdateSchema),
  doctorController.update,
);

export default router;
