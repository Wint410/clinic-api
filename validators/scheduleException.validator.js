
import { z } from "zod";

const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  "Время должно быть в формате ЧЧ:ММ"
);

export const scheduleExceptionSchema = z.object({
  date: z.string().date(),
  type: z.enum(["DAY_OFF", "EXTRA_SHIFT"]),
  reason: z.string().optional(),
  startTime: timeSchema.optional(),
  endTime: timeSchema.optional(),
}).refine(
  (data) => {
    if (data.type === "EXTRA_SHIFT") {
      return (
        data.startTime &&
        data.endTime &&
        data.startTime < data.endTime
      );
    }

    return true;
  },
  {
    message: "Для дополнительной смены укажите корректное время",
    path: ["startTime"],
  }
);
