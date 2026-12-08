import prisma from "../config/prisma.js";
import { buildReminderDedupeKey } from "../utils/notificationKeys.js";

export const createAppointmentNotifications = async (
  client,
  { appointmentId, patientId, doctorUserId, type, title, message },
) => {
  const recipients = [...new Set([patientId, doctorUserId].filter(Boolean))];
  if (!recipients.length) return;

  await client.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      appointmentId,
      type,
      title,
      message,
    })),
    skipDuplicates: true,
  });
};

export const getMyNotifications = async (userId) => {
  const select = {
    id: true,
    type: true,
    title: true,
    message: true,
    readAt: true,
    createdAt: true,
    appointmentId: true,
  };
  const [unread, read] = await Promise.all([
    prisma.notification.findMany({
      where: { userId, readAt: null },
      orderBy: { createdAt: "desc" },
      take: 30,
      select,
    }),
    prisma.notification.findMany({
      where: { userId, readAt: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 30,
      select,
    }),
  ]);
  return [...unread, ...read].slice(0, 30);
};

export const markAsRead = async (userId, notificationId) => {
  if (typeof notificationId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(notificationId)) {
    const error = new Error("Идентификатор уведомления имеет неверный формат");
    error.status = 400;
    throw error;
  }
  const notification = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  if (!notification) {
    const error = new Error("Уведомление не найдено");
    error.status = 404;
    throw error;
  }
  return prisma.notification.update({
    where: { id: notificationId },
    data: { readAt: notification.readAt || new Date() },
  });
};

export const markAllAsRead = async (userId) =>
  prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });

export const createUpcomingAppointmentReminders = async () => {
  const now = new Date();
  const from = new Date(now.getTime() + 23 * 60 * 60 * 1000 + 45 * 60 * 1000);
  const to = new Date(now.getTime() + 24 * 60 * 60 * 1000 + 15 * 60 * 1000);

  const appointments = await prisma.appointment.findMany({
    where: {
      status: "BOOKED",
      trashedAt: null,
      appointmentDate: { gte: from, lt: to },
    },
    select: {
      id: true,
      patientId: true,
      appointmentDate: true,
      doctor: { select: { userId: true } },
    },
  });

  let created = 0;
  for (const appointment of appointments) {
    const date = appointment.appointmentDate.toLocaleString("ru-RU", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Almaty",
    });
    const recipients = [...new Set([appointment.patientId, appointment.doctor.userId])];
    const result = await prisma.notification.createMany({
      data: recipients.map((userId) => ({
        userId,
        appointmentId: appointment.id,
        dedupeKey: buildReminderDedupeKey(
          appointment.id,
          userId,
          appointment.appointmentDate,
        ),
        type: "APPOINTMENT_REMINDER",
        title: "Напоминание о приёме",
        message: `Завтра у вас запланирован приём: ${date}.`,
      })),
      skipDuplicates: true,
    });
    created += result.count;
  }
  return { created };
};
