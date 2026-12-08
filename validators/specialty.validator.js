
import { z } from "zod";

export const specialtySchema = z.object({
  name: z.string().min(2),
  description: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});
