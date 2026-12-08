import test from "node:test";
import assert from "node:assert/strict";
import {
  getClinicDateString,
  getKazakhstanHoliday,
  getClinicDayType,
  normalizeDate,
} from "../utils/clinicCalendar.js";

test("календарь определяет фиксированные государственные праздники Казахстана", () => {
  assert.equal(getKazakhstanHoliday("2026-12-16")?.name, "День Независимости Республики Казахстан");
  assert.equal(getKazakhstanHoliday("2027-03-22")?.name, "Наурыз");
});

test("календарь переносит праздник, выпавший на выходной, на следующий рабочий день", () => {
  assert.equal(
    getKazakhstanHoliday("2026-10-26")?.name,
    "День Республики (перенесённый выходной)",
  );
  assert.equal(getKazakhstanHoliday("2026-03-15"), null);
  assert.equal(getKazakhstanHoliday("2026-08-30"), null);
  assert.equal(getKazakhstanHoliday("2027-03-15")?.name, "День Конституции Республики Казахстан");
  assert.equal(getKazakhstanHoliday("2026-05-27")?.name, "Первый день Курбан-айта");
  assert.equal(getKazakhstanHoliday("2029-01-07")?.name, "Православное Рождество");
  assert.equal(getKazakhstanHoliday("2029-01-08"), null);
  assert.equal(getKazakhstanHoliday("2026-03-24")?.name, "Наурыз (перенесённый выходной)");
  assert.equal(getKazakhstanHoliday("2026-03-25")?.name, "Наурыз (перенесённый выходной)");
});

test("праздник закрывает обычное расписание, но дополнительная смена может его открыть", () => {
  assert.equal(getClinicDayType("2026-12-16").closed, true);
  assert.equal(getClinicDayType("2026-12-16", "EXTRA_SHIFT").closed, false);
  assert.equal(getClinicDayType("2026-12-16", "DAY_OFF").closed, true);
});

test("дата проверяется строго в формате YYYY-MM-DD", () => {
  assert.equal(normalizeDate("2026-12-08"), "2026-12-08");
  assert.equal(normalizeDate("2026-02-30"), null);
  assert.equal(normalizeDate("08.12.2026"), null);
});


test("дата приёма определяется по часовому поясу Алматы, а не по UTC", () => {
  assert.equal(getClinicDateString(new Date("2026-12-07T20:00:00.000Z")), "2026-12-08");
  assert.equal(getClinicDateString(new Date("2026-12-08T00:00:00.000Z")), "2026-12-08");
});
