import prisma from "../config/prisma.js";
import {
  getClinicDateString,
  getClinicDayType,
  normalizeDate,
} from "../utils/clinicCalendar.js";
import { createAppointmentNotifications } from "./notification.service.js";

const TIME_OFFSET = "+05:00";
const TRASH_RETENTION_DAYS = 30;

const createError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const ensureUuid = (value, label = "Идентификатор") => {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  ) {
    throw createError(`${label} имеет неверный формат`, 400);
  }
};

const timeString = (value) => value.toISOString().slice(11, 16);
const dayStart = (date) => new Date(`${date}T00:00:00.000${TIME_OFFSET}`);
const dayEnd = (date) =>
  new Date(dayStart(date).getTime() + 24 * 60 * 60 * 1000);

const createSlotsWithClient = async (
  client,
  doctorId,
  date,
  ignoreAppointmentId = null,
) => {
  ensureUuid(doctorId, "Идентификатор врача");
  if (ignoreAppointmentId)
    ensureUuid(ignoreAppointmentId, "Идентификатор записи");
  const normalizedDate = normalizeDate(date);
  if (!normalizedDate)
    throw createError("Укажите дату в формате ГГГГ-ММ-ДД", 400);

  const doctor = await client.doctor.findUnique({
    where: { id: doctorId },
    select: {
      id: true,
      employmentStatus: true,
      appointmentDuration: true,
      specialty: { select: { isActive: true } },
    },
  });
  if (
    !doctor ||
    doctor.employmentStatus !== "ACTIVE" ||
    !doctor.specialty.isActive
  ) {
    throw createError("Врач или его специальность недоступны для записи", 404);
  }

  const dateObject = new Date(`${normalizedDate}T00:00:00.000Z`);
  const exception = await client.doctorScheduleException.findFirst({
    where: { doctorId, date: dateObject },
  });
  const dayType = getClinicDayType(normalizedDate, exception?.type);
  if (dayType.closed) return [];

  const dayOfWeek = dateObject.getUTCDay();
  const schedules =
    exception?.type === "EXTRA_SHIFT"
      ? [{ startTime: exception.startTime, endTime: exception.endTime }]
      : await client.doctorSchedule.findMany({
          where: { doctorId, dayOfWeek },
          orderBy: { startTime: "asc" },
        });

  if (!schedules.length) return [];

  const appointments = await client.appointment.findMany({
    where: {
      doctorId,
      status: "BOOKED",
      trashedAt: null,
      appointmentDate: {
        gte: dayStart(normalizedDate),
        lt: dayEnd(normalizedDate),
      },
      ...(ignoreAppointmentId ? { id: { not: ignoreAppointmentId } } : {}),
    },
    select: { id: true, appointmentDate: true, duration: true },
  });

  const duration = doctor.appointmentDuration || 20;
  const now = new Date();
  const slots = new Map();

  for (const schedule of schedules) {
    const start = timeString(schedule.startTime);
    const end = timeString(schedule.endTime);
    let minutes = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5));
    const endMinutes = Number(end.slice(0, 2)) * 60 + Number(end.slice(3, 5));

    while (minutes + duration <= endMinutes) {
      const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
      const mins = String(minutes % 60).padStart(2, "0");
      const slotStart = new Date(
        `${normalizedDate}T${hours}:${mins}:00${TIME_OFFSET}`,
      );
      const slotEnd = new Date(slotStart.getTime() + duration * 60_000);
      const occupied = appointments.some((appointment) => {
        const appointmentEnd = new Date(
          appointment.appointmentDate.getTime() + appointment.duration * 60_000,
        );
        return (
          slotStart < appointmentEnd && slotEnd > appointment.appointmentDate
        );
      });

      if (slotStart > now && !occupied) {
        slots.set(slotStart.toISOString(), {
          start: slotStart,
          end: slotEnd,
          duration,
        });
      }
      minutes += duration;
    }
  }

  return [...slots.values()].sort((a, b) => a.start - b.start);
};

const acquireBookingLocks = async (tx, patientId, doctorId) => {
  const keys = [`doctor:${doctorId}`, `patient:${patientId}`].sort();

  for (const key of keys) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
  }
};

export const createForPatientInTransaction = async (
  tx,
  patientId,
  data,
  { notify = true } = {},
) => {
  const patient = await tx.user.findUnique({ where: { id: patientId } });
  if (!patient || patient.role !== "USER")
    throw createError("Пациент не найден", 404);

  const appointmentDate = new Date(data.appointmentDate);
  if (
    !Number.isFinite(appointmentDate.getTime()) ||
    appointmentDate <= new Date()
  ) {
    throw createError("Нельзя записаться на прошедшее время", 400);
  }

  await acquireBookingLocks(tx, patientId, data.doctorId);

  const activeAppointments = await tx.appointment.count({
    where: {
      patientId,
      status: "BOOKED",
      trashedAt: null,
      appointmentDate: { gte: new Date() },
    },
  });
  if (activeAppointments >= 10) {
    throw createError("Достигнут лимит в 10 активных записей", 400);
  }

  const date = getClinicDateString(appointmentDate);
  const availableSlots = await createSlotsWithClient(tx, data.doctorId, date);
  const selectedSlot = availableSlots.find(
    (slot) => slot.start.getTime() === appointmentDate.getTime(),
  );
  if (!selectedSlot)
    throw createError("Выбранное время уже занято или недоступно", 409);

  const [appointment, doctor] = await Promise.all([
    tx.appointment.create({
      data: {
        patientId,
        doctorId: data.doctorId,
        appointmentDate,
        duration: selectedSlot.duration,
        reason: data.reason?.trim() || null,
        patientFirstName: patient.firstName,
        patientLastName: patient.lastName,
        patientMiddleName: patient.middleName,
        patientPhone: patient.phone,
      },
      include: {
        doctor: {
          select: {
            user: {
              select: { firstName: true, lastName: true, middleName: true },
            },
            specialty: { select: { name: true } },
          },
        },
      },
    }),
    tx.doctor.findUnique({
      where: { id: data.doctorId },
      select: { userId: true },
    }),
  ]);

  if (notify) {
    await createAppointmentNotifications(tx, {
      appointmentId: appointment.id,
      patientId,
      doctorUserId: doctor.userId,
      type: "APPOINTMENT_CREATED",
      title: "Новая запись на приём",
      message: `Создана запись на ${appointmentDate.toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Almaty" })}.`,
    });
  }
  return appointment;
};

export const getAvailableSlots = (doctorId, date, ignoreAppointmentId = null) =>
  createSlotsWithClient(prisma, doctorId, date, ignoreAppointmentId);

export const getAvailableSlotsRange = async (doctorId, fromDate, days = 60) => {
  ensureUuid(doctorId, "Идентификатор врача");
  const start = normalizeDate(fromDate);
  if (!start)
    throw createError("Укажите начальную дату в формате ГГГГ-ММ-ДД", 400);
  const count = Number(days);
  if (!Number.isInteger(count) || count < 1 || count > 60) {
    throw createError("Период поиска должен составлять от 1 до 60 дней", 400);
  }

  const dates = [];
  const date = new Date(`${start}T00:00:00.000Z`);
  for (let index = 0; index < count; index += 1) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }

  const results = [];
  for (let offset = 0; offset < dates.length; offset += 6) {
    const batch = dates.slice(offset, offset + 6);
    const dailySlots = await Promise.all(
      batch.map(async (current) => ({
        date: current,
        slots: await createSlotsWithClient(prisma, doctorId, current),
      })),
    );
    results.push(...dailySlots.filter((item) => item.slots.length));
  }
  return results;
};

export const create = async (patientId, data) =>
  prisma.$transaction((tx) =>
    createForPatientInTransaction(tx, patientId, data),
  );

export const getMyAppointments = async (patientId) =>
  prisma.appointment.findMany({
    where: { patientId, trashedAt: null },
    orderBy: [{ appointmentDate: "asc" }],
    include: {
      doctor: {
        select: {
          id: true,
          specialty: { select: { name: true } },
          user: {
            select: { firstName: true, lastName: true, middleName: true },
          },
        },
      },
    },
  });

export const getDoctorAppointments = async (userId) => {
  const doctor = await prisma.doctor.findUnique({ where: { userId } });
  if (!doctor) throw createError("Врач не найден", 404);

  return prisma.appointment.findMany({
    where: { doctorId: doctor.id, trashedAt: null },
    orderBy: { appointmentDate: "asc" },
    select: {
      id: true,
      patientId: true,
      appointmentDate: true,
      duration: true,
      reason: true,
      status: true,
      patientFirstName: true,
      patientLastName: true,
      patientMiddleName: true,
      patientPhone: true,
    },
  });
};

const appointmentDetailsSelect = {
  id: true,
  patientId: true,
  doctorId: true,
  appointmentDate: true,
  duration: true,
  reason: true,
  comment: true,
  status: true,
  trashedAt: true,
  patientFirstName: true,
  patientLastName: true,
  patientMiddleName: true,
  patientPhone: true,
  patient: { select: { id: true, email: true } },
  doctor: {
    select: {
      id: true,
      user: { select: { firstName: true, lastName: true, middleName: true } },
      specialty: { select: { name: true } },
    },
  },
};

export const getById = async (appointmentId) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    select: appointmentDetailsSelect,
  });
  if (!appointment) throw createError("Запись не найдена", 404);
  return appointment;
};

export const updateAppointment = async (appointmentId, data) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  if (data.doctorId) ensureUuid(data.doctorId, "Идентификатор врача");
  return prisma.$transaction(async (tx) => {
    const current = await tx.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!current || current.trashedAt)
      throw createError("Запись не найдена", 404);
    if (current.status !== "BOOKED")
      throw createError("Изменять можно только запланированную запись", 400);

    const nextDoctorId = data.doctorId || current.doctorId;
    const nextDate = data.appointmentDate
      ? new Date(data.appointmentDate)
      : current.appointmentDate;
    if (!Number.isFinite(nextDate.getTime()) || nextDate <= new Date()) {
      throw createError("Дата приёма должна быть в будущем", 400);
    }

    if (
      nextDoctorId !== current.doctorId ||
      nextDate.getTime() !== current.appointmentDate.getTime()
    ) {
      await acquireBookingLocks(tx, current.patientId, nextDoctorId);
      const date = getClinicDateString(nextDate);
      const slots = await createSlotsWithClient(
        tx,
        nextDoctorId,
        date,
        current.id,
      );
      const slot = slots.find(
        (item) => item.start.getTime() === nextDate.getTime(),
      );
      if (!slot)
        throw createError("Выбранное время уже занято или недоступно", 409);
      data.duration = slot.duration;
    }

    const updated = await tx.appointment.update({
      where: { id: appointmentId },
      data: {
        ...(data.doctorId ? { doctorId: nextDoctorId } : {}),
        ...(data.appointmentDate ? { appointmentDate: nextDate } : {}),
        ...(data.duration ? { duration: data.duration } : {}),
        ...(data.reason !== undefined ? { reason: data.reason || null } : {}),
        ...(data.comment !== undefined
          ? { comment: data.comment || null }
          : {}),
      },
      select: appointmentDetailsSelect,
    });

    const scheduleChanged =
      nextDoctorId !== current.doctorId ||
      nextDate.getTime() !== current.appointmentDate.getTime();
    if (scheduleChanged) {
      const [oldDoctor, nextDoctor] = await Promise.all([
        tx.doctor.findUnique({
          where: { id: current.doctorId },
          select: { userId: true },
        }),
        tx.doctor.findUnique({
          where: { id: nextDoctorId },
          select: { userId: true },
        }),
      ]);

      if (nextDoctorId !== current.doctorId && oldDoctor?.userId) {
        await tx.notification.create({
          data: {
            userId: oldDoctor.userId,
            appointmentId,
            type: "APPOINTMENT_CANCELLED",
            title: "Запись передана другому врачу",
            message: "Администратор изменил врача для этой записи.",
          },
        });
      }

      await createAppointmentNotifications(tx, {
        appointmentId,
        patientId: current.patientId,
        doctorUserId: nextDoctor?.userId,
        type: "APPOINTMENT_RESCHEDULED",
        title: "Запись изменена",
        message: `Новое время приёма: ${nextDate.toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Almaty" })}.`,
      });
    }

    return updated;
  });
};

export const cancel = async (patientId, appointmentId) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: { id: appointmentId, patientId, trashedAt: null },
      include: { doctor: { select: { userId: true } } },
    });
    if (!appointment) throw createError("Запись не найдена", 404);
    if (appointment.status !== "BOOKED")
      throw createError("Эту запись нельзя отменить", 400);
    if (appointment.appointmentDate <= new Date())
      throw createError("Нельзя отменить прошедшую запись", 400);

    const updated = await tx.appointment.update({
      where: { id: appointmentId },
      data: { status: "CANCELLED" },
    });
    await createAppointmentNotifications(tx, {
      appointmentId,
      patientId,
      doctorUserId: appointment.doctor.userId,
      type: "APPOINTMENT_CANCELLED",
      title: "Запись отменена",
      message: "Запись на приём была отменена пациентом.",
    });
    return updated;
  });
};

export const reschedule = async (patientId, appointmentId, appointmentDate) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findFirst({
      where: { id: appointmentId, patientId, trashedAt: null },
      include: { doctor: { select: { userId: true } } },
    });
    if (!appointment) throw createError("Запись не найдена", 404);
    if (appointment.status !== "BOOKED")
      throw createError("Перенести можно только запланированную запись", 400);
    if (appointment.appointmentDate <= new Date())
      throw createError("Нельзя переносить прошедшую запись", 400);

    const nextDate = new Date(appointmentDate);
    if (!Number.isFinite(nextDate.getTime()) || nextDate <= new Date()) {
      throw createError("Выберите дату и время в будущем", 400);
    }

    await acquireBookingLocks(tx, patientId, appointment.doctorId);
    const date = getClinicDateString(nextDate);
    const slots = await createSlotsWithClient(
      tx,
      appointment.doctorId,
      date,
      appointment.id,
    );
    const selected = slots.find(
      (slot) => slot.start.getTime() === nextDate.getTime(),
    );
    if (!selected)
      throw createError("Выбранное время уже занято или недоступно", 409);

    const updated = await tx.appointment.update({
      where: { id: appointmentId },
      data: { appointmentDate: nextDate, duration: selected.duration },
    });
    await createAppointmentNotifications(tx, {
      appointmentId,
      patientId,
      doctorUserId: appointment.doctor.userId,
      type: "APPOINTMENT_RESCHEDULED",
      title: "Запись перенесена",
      message: `Новое время приёма: ${nextDate.toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Almaty" })}.`,
    });
    return updated;
  });
};

export const updateStatus = async (appointmentId, status, userId, role) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findUnique({
      where: { id: appointmentId },
      include: { doctor: { select: { userId: true } } },
    });
    if (!appointment || appointment.trashedAt !== null)
      throw createError("Запись не найдена", 404);
    if (appointment.status !== "BOOKED")
      throw createError("Статус этой записи нельзя изменить", 400);

    if (role === "DOCTOR" && appointment.doctor.userId !== userId) {
      throw createError("Нет доступа к этой записи", 403);
    }
    const appointmentEnd = new Date(
      appointment.appointmentDate.getTime() + appointment.duration * 60_000,
    );
    if (appointmentEnd > new Date())
      throw createError("Нельзя изменить статус до окончания приёма", 400);

    const updated = await tx.appointment.update({
      where: { id: appointmentId },
      data: { status },
    });
    await createAppointmentNotifications(tx, {
      appointmentId,
      patientId: appointment.patientId,
      doctorUserId: appointment.doctor.userId,
      type:
        status === "COMPLETED"
          ? "APPOINTMENT_COMPLETED"
          : "APPOINTMENT_NO_SHOW",
      title: status === "COMPLETED" ? "Приём завершён" : "Отмечена неявка",
      message:
        status === "COMPLETED"
          ? "Врач отметил приём как завершённый."
          : "Врач отметил, что пациент не явился на приём.",
    });
    return updated;
  });
};

export const moveToTrash = async (appointmentId) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
  });
  if (!appointment) throw createError("Запись не найдена", 404);
  if (appointment.trashedAt !== null)
    throw createError("Запись уже находится в корзине", 400);
  return prisma.appointment.update({
    where: { id: appointmentId },
    data: { trashedAt: new Date() },
  });
};

export const getTrash = async () =>
  prisma.appointment.findMany({
    where: { trashedAt: { not: null } },
    orderBy: { trashedAt: "desc" },
    select: appointmentDetailsSelect,
  });

export const restore = async (appointmentId) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!appointment) throw createError("Запись не найдена", 404);
    if (appointment.trashedAt === null)
      throw createError("Запись не находится в корзине", 400);

    if (
      appointment.status === "BOOKED" &&
      appointment.appointmentDate > new Date()
    ) {
      await acquireBookingLocks(
        tx,
        appointment.patientId,
        appointment.doctorId,
      );
      const activeAppointments = await tx.appointment.count({
        where: {
          patientId: appointment.patientId,
          status: "BOOKED",
          trashedAt: null,
          appointmentDate: { gte: new Date() },
        },
      });
      if (activeAppointments >= 10)
        throw createError("Достигнут лимит в 10 активных записей", 400);

      const date = getClinicDateString(appointment.appointmentDate);
      const slots = await createSlotsWithClient(tx, appointment.doctorId, date);
      if (
        !slots.some(
          (slot) =>
            slot.start.getTime() === appointment.appointmentDate.getTime(),
        )
      ) {
        throw createError("Это время уже занято или недоступно", 409);
      }
    }
    return tx.appointment.update({
      where: { id: appointmentId },
      data: { trashedAt: null },
    });
  });
};

export const permanentlyDelete = async (appointmentId) => {
  ensureUuid(appointmentId, "Идентификатор записи");
  const appointment = await prisma.appointment.findUnique({
    where: { id: appointmentId },
  });
  if (!appointment) throw createError("Запись не найдена", 404);
  if (appointment.trashedAt === null)
    throw createError("Сначала переместите запись в корзину", 400);
  return prisma.appointment.delete({ where: { id: appointmentId } });
};

export const cleanupTrash = async () => {
  const expirationDate = new Date(
    Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000,
  );
  return prisma.appointment.deleteMany({
    where: { trashedAt: { lte: expirationDate } },
  });
};
