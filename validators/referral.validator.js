import { z } from "zod";

export const referralBookingSchema = z.object({
  patientId: z.string().uuid(),
  targetDoctorId: z.string().uuid(),
  appointmentDate: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(2).max(500),
});
