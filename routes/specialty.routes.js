
import { Router } from "express";
import * as specialtyController from "../controllers/specialty.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate, validateUuidParams } from "../middleware/validate.js";
import { specialtySchema } from "../validators/specialty.validator.js";

const router = Router();

router.get("/admin", requireAuth, requireRole("ADMIN"), specialtyController.getAllForAdmin);
router.get("/", specialtyController.getAll);
router.get(
  "/:id",
  requireAuth,
  requireRole("DOCTOR", "ADMIN"),
  validateUuidParams("id"),
  specialtyController.getById,
);

router.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  validate(specialtySchema),
  specialtyController.create
);

router.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  validate(specialtySchema.partial().refine((data) => Object.keys(data).length > 0, {
    message: "Укажите хотя бы одно поле для изменения",
  })),
  specialtyController.update
);

router.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validateUuidParams("id"),
  specialtyController.remove
);

export default router;
