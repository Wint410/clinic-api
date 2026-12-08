import { z } from "zod";

export const appointmentSchema = z.object({
  doctorId: z.string().uuid(),
  appointmentDate: z.string().datetime({ offset: true }),
  reason: z.string().trim().max(500).optional(),
});

export const appointmentStatusSchema = z.object({
  status: z.enum(["COMPLETED", "NO_SHOW"]),
});

export const appointmentRescheduleSchema = z.object({
  appointmentDate: z.string().datetime({ offset: true }),
});

export const appointmentUpdateSchema = z.object({
  doctorId: z.string().uuid().optional(),
  appointmentDate: z.string().datetime({ offset: true }).optional(),
  reason: z.string().trim().max(500).nullable().optional(),
  comment: z.string().trim().max(1000).nullable().optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "Укажите хотя бы одно поле для изменения",
});
