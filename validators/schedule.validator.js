
import { z } from "zod";

const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Время должно быть в формате ЧЧ:ММ"
);

export const scheduleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: timeSchema,
  endTime: timeSchema,
}).refine(
  (data) => data.startTime < data.endTime,
  {
    message: "Время окончания должно быть позже времени начала",
    path: ["endTime"],
  }
);

export const scheduleUpdateSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "Укажите хотя бы одно поле для изменения",
});


export const scheduleTemplateSchema = z.object({
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  startTime: timeSchema,
  endTime: timeSchema,
  replaceExisting: z.boolean().optional().default(false),
}).refine((data) => data.startTime < data.endTime, {
  message: "Время окончания должно быть позже времени начала",
  path: ["endTime"],
});
