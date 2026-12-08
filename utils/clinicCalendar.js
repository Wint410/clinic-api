const FIXED_KAZAKHSTAN_HOLIDAYS = [
  [1, 1, "Новый год", true],
  [1, 2, "Новый год", true],
  [1, 7, "Православное Рождество", false],
  [3, 8, "Международный женский день", true],
  [3, 15, "День Конституции Республики Казахстан", true],
  [3, 21, "Наурыз", true],
  [3, 22, "Наурыз", true],
  [3, 23, "Наурыз", true],
  [5, 1, "Праздник единства народа Казахстана", true],
  [5, 7, "День защитника Отечества", true],
  [5, 9, "День Победы", true],
  [7, 6, "День столицы", true],
  [10, 25, "День Республики", true],
  [12, 16, "День Независимости Республики Казахстан", true],
];

const pad = (value) => String(value).padStart(2, "0");

export const getClinicDateString = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return null;

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Almaty",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date).map((part) => [part.type, part.value]),
  );

  return `${parts.year}-${parts.month}-${parts.day}`;
};

export const normalizeDate = (value) => {
  if (value instanceof Date) {
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    return null;
  }
  return value;
};

const shiftToNextWorkingDay = (date, occupied) => {
  const result = new Date(`${date}T00:00:00.000Z`);
  do {
    result.setUTCDate(result.getUTCDate() + 1);
  } while ([0, 6].includes(result.getUTCDay()) || occupied.has(result.toISOString().slice(0, 10)));
  return result.toISOString().slice(0, 10);
};

export const getKazakhstanHoliday = (value) => {
  const date = normalizeDate(value);
  if (!date) return null;
  const [year, month, day] = date.split("-").map(Number);

  // С 1 июля 2026 года День Конституции отмечается 15 марта вместо 30 августа.
  // Для дат до вступления изменения в силу сохраняется прежняя дата.
  const holidays = FIXED_KAZAKHSTAN_HOLIDAYS
    .filter(([holidayMonth, holidayDay]) => {
      if (holidayMonth === 3 && holidayDay === 15) return year >= 2027;
      return true;
    })
    .filter(([holidayMonth]) => holidayMonth === month)
    .map(([holidayMonth, holidayDay, name, transferable]) => ({
      date: `${year}-${pad(holidayMonth)}-${pad(holidayDay)}`,
      name,
      transferable,
    }));

  if (year < 2026 && month === 8 && day === 30) {
    holidays.push({ date: `${year}-08-30`, name: "День Конституции Республики Казахстан", transferable: true });
  }
  if (year === 2026 && month === 5 && day === 27) {
    holidays.push({ date: `${year}-05-27`, name: "Первый день Курбан-айта", transferable: false });
  }

  const fixed = holidays.find((holiday) => holiday.date === date);
  if (fixed) return { date: fixed.date, name: fixed.name };

  const occupied = new Set(holidays.map((holiday) => holiday.date));
  for (const holiday of holidays) {
    if (!holiday.transferable) continue;
    const holidayDate = new Date(`${holiday.date}T00:00:00.000Z`);
    if ([0, 6].includes(holidayDate.getUTCDay())) {
      const transferred = shiftToNextWorkingDay(holiday.date, occupied);
      if (transferred === date) {
        return { date, name: `${holiday.name} (перенесённый выходной)` };
      }
      occupied.add(transferred);
    }
  }
  return null;
};

export const getClinicDayType = (value, exceptionType = null) => {
  if (exceptionType === "DAY_OFF") return { closed: true, reason: "Выходной по расписанию врача" };
  if (exceptionType === "EXTRA_SHIFT") return { closed: false, reason: null };
  const holiday = getKazakhstanHoliday(value);
  return holiday
    ? { closed: true, reason: `Государственный праздник: ${holiday.name}` }
    : { closed: false, reason: null };
};
