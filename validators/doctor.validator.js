import { z } from "zod";

export const doctorSchema = z.object({
  firstName: z.string().trim().min(2),
  lastName: z.string().trim().min(2),
  middleName: z.string().trim().optional(),
  birthDate: z.string().date(),
  phone: z.string().trim().min(10),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  specialtyId: z.string().uuid(),
  appointmentDuration: z.coerce.number().int().min(10).max(120).multipleOf(5).optional(),
});

export const doctorUpdateSchema = z.object({
  firstName: z.string().trim().min(2).optional(),
  lastName: z.string().trim().min(2).optional(),
  middleName: z.string().trim().optional(),
  birthDate: z.string().date().optional(),
  phone: z.string().trim().min(10).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  specialtyId: z.string().uuid().optional(),
  employmentStatus: z.enum(["ACTIVE", "ON_LEAVE", "INACTIVE"]).optional(),
  appointmentDuration: z.coerce.number().int().min(10).max(120).multipleOf(5).optional(),
  removePhoto: z.enum(["true", "false"]).optional(),
});
