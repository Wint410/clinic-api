import { Router } from "express";
import * as referralController from "../controllers/referral.controller.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { referralBookingSchema } from "../validators/referral.validator.js";

const router = Router();
router.use(requireAuth, requireRole("DOCTOR"));
router.get("/my", referralController.getMine);
router.post("/", validate(referralBookingSchema), referralController.create);

export default router;
