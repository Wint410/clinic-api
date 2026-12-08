import prisma from "../config/prisma.js";
import { createForPatientInTransaction } from "./appointment.service.js";
import { createAppointmentNotifications } from "./notification.service.js";

const createError = (message, status) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

export const createReferralBooking = async (referringUserId, data) => {
  return prisma.$transaction(async (tx) => {
    const referringDoctor = await tx.doctor.findUnique({
      where: { userId: referringUserId },
      select: { id: true, employmentStatus: true, specialty: { select: { isActive: true } } },
    });
    if (!referringDoctor) throw createError("Профиль врача не найден", 404);
    if (referringDoctor.employmentStatus !== "ACTIVE" || !referringDoctor.specialty.isActive) {
      throw createError("Неактивный врач не может создавать направления", 403);
    }

    const targetDoctor = await tx.doctor.findUnique({
      where: { id: data.targetDoctorId },
      include: { specialty: true, user: { select: { id: true } } },
    });
    if (!targetDoctor || targetDoctor.employmentStatus !== "ACTIVE" || !targetDoctor.specialty.isActive) {
      throw createError("Выбранный специалист недоступен", 404);
    }
    if (targetDoctor.id === referringDoctor.id) {
      throw createError("Нельзя направить пациента к самому себе", 400);
    }
    if (/(терапевт|терапия)/i.test(targetDoctor.specialty.name)) {
      throw createError("Нельзя выбрать терапевта в качестве целевого специалиста", 400);
    }

    const sourceAppointment = await tx.appointment.findFirst({
      where: {
        patientId: data.patientId,
        doctorId: referringDoctor.id,
        trashedAt: null,
        status: { in: ["BOOKED", "COMPLETED"] },
      },
    });
    if (!sourceAppointment) {
      throw createError("Можно направлять только пациента, который обращался к вам", 403);
    }

    const appointment = await createForPatientInTransaction(tx, data.patientId, {
      doctorId: targetDoctor.id,
      appointmentDate: data.appointmentDate,
      reason: data.reason,
    }, { notify: false });

    const referral = await tx.referral.create({
      data: {
        appointmentId: appointment.id,
        patientId: data.patientId,
        referringDoctorId: referringDoctor.id,
        targetDoctorId: targetDoctor.id,
        reason: data.reason,
        status: "USED",
        expiresAt: new Date(new Date(data.appointmentDate).getTime() + 24 * 60 * 60 * 1000),
      },
    });

    await createAppointmentNotifications(tx, {
      appointmentId: appointment.id,
      patientId: data.patientId,
      doctorUserId: targetDoctor.user.id,
      type: "REFERRAL_CREATED",
      title: "Запись по направлению",
      message: `Врач направил вас к специалисту ${targetDoctor.specialty.name}. Запись создана.`,
    });

    return { referral, appointment };
  });
};

export const getSentReferrals = async (userId) => {
  const doctor = await prisma.doctor.findUnique({ where: { userId } });
  if (!doctor) throw createError("Профиль врача не найден", 404);
  return prisma.referral.findMany({
    where: { referringDoctorId: doctor.id },
    orderBy: { createdAt: "desc" },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, middleName: true } },
      targetDoctor: {
        select: {
          id: true,
          user: { select: { firstName: true, lastName: true, middleName: true } },
          specialty: { select: { name: true } },
        },
      },
      appointment: {
        select: { id: true, appointmentDate: true, duration: true, status: true },
      },
    },
  });
};
