import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import specialtyRoutes from "./routes/specialty.routes.js";
import doctorRoutes from "./routes/doctor.routes.js";
import scheduleRoutes from "./routes/schedule.routes.js";
import scheduleExceptionRoutes from "./routes/scheduleException.routes.js";
import appointmentRoutes from "./routes/appointment.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import referralRoutes from "./routes/referral.routes.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { cleanupTrash } from "./services/appointment.service.js";
import { createUpcomingAppointmentReminders } from "./services/notification.service.js";

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        "img-src": ["'self'", "data:", "blob:"],
        "media-src": ["'self'", "blob:"],
      },
    },
  }),
);
app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
  }),
);

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/specialties", specialtyRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/schedule-exceptions", scheduleExceptionRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/referrals", referralRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API-маршрут не найден" });
});

app.use(errorHandler);

const PORT = process.env.PORT || 3000;
const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000;

app.listen(PORT, () => {
  console.log(`Сервер запущен на порту http://localhost:${PORT}`);

  const runMaintenance = async () => {
    try {
      await cleanupTrash();
      await createUpcomingAppointmentReminders();
    } catch (error) {
      console.error("Ошибка фонового обслуживания:", error);
    }
  };

  runMaintenance();
  setInterval(runMaintenance, 15 * 60 * 1000);
});
