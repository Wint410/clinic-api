import { Router } from "express";
import * as notificationController from "../controllers/notification.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validateUuidParams } from "../middleware/validate.js";

const router = Router();
router.use(requireAuth);
router.get("/", notificationController.getMine);
router.patch("/read-all", notificationController.markAllRead);
router.patch("/:id/read", validateUuidParams("id"), notificationController.markRead);

export default router;
