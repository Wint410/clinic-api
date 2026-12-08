import test from "node:test";
import assert from "node:assert/strict";
import { buildReminderDedupeKey } from "../utils/notificationKeys.js";

const appointmentId = "b7f3d4a0-7f1e-4b7a-8a1f-0e9d6d8f1234";
const userId = "c8f4d5b1-8f2e-4c8b-9b2f-1f0e7e9a2345";

test("одно и то же напоминание не создаётся повторно", () => {
  const first = buildReminderDedupeKey(appointmentId, userId, "2027-01-05T05:00:00.000Z");
  const second = buildReminderDedupeKey(appointmentId, userId, "2027-01-05T05:00:00.000Z");
  assert.equal(first, second);
});

test("после переноса записи создаётся отдельный ключ напоминания", () => {
  const beforeReschedule = buildReminderDedupeKey(appointmentId, userId, "2027-01-05T05:00:00.000Z");
  const afterReschedule = buildReminderDedupeKey(appointmentId, userId, "2027-01-06T05:00:00.000Z");
  assert.notEqual(beforeReschedule, afterReschedule);
});
