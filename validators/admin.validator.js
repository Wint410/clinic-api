import { z } from "zod";

export const patientSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  middleName: z.string().optional(),
  birthDate: z.string().date(),
  phone: z.string().trim().min(10),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
});
