import prisma from "../config/prisma.js";

const makeError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  return error;
};
const toMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toTimeDate = (time) => new Date(`1970-01-01T${time}:00.000Z`);
const formatTime = (value) => value.toISOString().slice(11, 16);

const ensureNoOverlap = async (client, doctorId, dayOfWeek, startTime, endTime, excludeId = null) => {
  const existing = await client.doctorSchedule.findMany({
    where: {
      doctorId,
      dayOfWeek,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (existing.some((item) => start < toMinutes(formatTime(item.endTime)) && end > toMinutes(formatTime(item.startTime)))) {
    throw makeError("Рабочее время пересекается с уже существующим расписанием", 409);
  }
};

export const getByDoctor = async (doctorId) =>
  prisma.doctorSchedule.findMany({
    where: { doctorId },
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  });

export const create = async (data) => {
  const doctor = await prisma.doctor.findUnique({ where: { id: data.doctorId } });
  if (!doctor) throw makeError("Врач не найден", 404);
  await ensureNoOverlap(prisma, data.doctorId, data.dayOfWeek, data.startTime, data.endTime);
  return prisma.doctorSchedule.create({
    data: {
      doctorId: data.doctorId,
      dayOfWeek: data.dayOfWeek,
      startTime: toTimeDate(data.startTime),
      endTime: toTimeDate(data.endTime),
    },
  });
};

export const createTemplate = async (doctorId, data) => {
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) throw makeError("Врач не найден", 404);
  const days = [...new Set(data.days)].sort((a, b) => a - b);
  if (!days.length) throw makeError("Выберите хотя бы один рабочий день", 400);

  return prisma.$transaction(async (tx) => {
    if (data.replaceExisting) {
      await tx.doctorSchedule.deleteMany({ where: { doctorId, dayOfWeek: { in: days } } });
    }

    for (const dayOfWeek of days) {
      await ensureNoOverlap(tx, doctorId, dayOfWeek, data.startTime, data.endTime);
    }

    await tx.doctorSchedule.createMany({
      data: days.map((dayOfWeek) => ({
        doctorId,
        dayOfWeek,
        startTime: toTimeDate(data.startTime),
        endTime: toTimeDate(data.endTime),
      })),
    });

    return tx.doctorSchedule.findMany({
      where: { doctorId },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    });
  });
};

export const update = async (id, data) => {
  const schedule = await prisma.doctorSchedule.findUnique({ where: { id } });
  if (!schedule) throw makeError("Расписание не найдено", 404);

  const nextDay = data.dayOfWeek ?? schedule.dayOfWeek;
  const nextStart = data.startTime ?? formatTime(schedule.startTime);
  const nextEnd = data.endTime ?? formatTime(schedule.endTime);
  if (toMinutes(nextStart) >= toMinutes(nextEnd)) {
    throw makeError("Время окончания должно быть позже времени начала", 400);
  }
  await ensureNoOverlap(prisma, schedule.doctorId, nextDay, nextStart, nextEnd, id);

  return prisma.doctorSchedule.update({
    where: { id },
    data: {
      dayOfWeek: nextDay,
      startTime: toTimeDate(nextStart),
      endTime: toTimeDate(nextEnd),
    },
  });
};

export const remove = async (id) => {
  const schedule = await prisma.doctorSchedule.findUnique({ where: { id } });
  if (!schedule) throw makeError("Расписание не найдено", 404);
  return prisma.doctorSchedule.delete({ where: { id } });
};
