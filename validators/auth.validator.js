
import { z } from "zod";

export const registerSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  middleName: z.string().optional(),
  birthDate: z.string().date(),
  phone: z.string().min(10),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
