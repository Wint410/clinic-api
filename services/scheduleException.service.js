
import prisma from "../config/prisma.js";

export const getByDoctor = async (doctorId) => {
  return prisma.doctorScheduleException.findMany({
    where: { doctorId },
    orderBy: { date: "asc" },
  });
};

export const create = async (data) => {
  const doctor = await prisma.doctor.findUnique({
    where: { id: data.doctorId },
  });

  if (!doctor) {
    const error = new Error("Врач не найден");
    error.status = 404;
    throw error;
  }

  const existing = await prisma.doctorScheduleException.findFirst({
    where: { doctorId: data.doctorId, date: new Date(`${data.date}T00:00:00.000Z`) },
  });
  if (existing) {
    const error = new Error("Для этой даты уже задано исключение расписания");
    error.status = 409;
    throw error;
  }

  return prisma.doctorScheduleException.create({
    data: {
      doctorId: data.doctorId,
      date: new Date(`${data.date}T00:00:00.000Z`),
      type: data.type,
      reason: data.reason,
      startTime: data.startTime
        ? new Date(`1970-01-01T${data.startTime}:00.000Z`)
        : null,
      endTime: data.endTime
        ? new Date(`1970-01-01T${data.endTime}:00.000Z`)
        : null,
    },
  });
};

export const remove = async (id) => {
  const exception = await prisma.doctorScheduleException.findUnique({
    where: { id },
  });

  if (!exception) {
    const error = new Error("Исключение расписания не найдено");
    error.status = 404;
    throw error;
  }

  return prisma.doctorScheduleException.delete({
    where: { id },
  });
};
