import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

export const getPatients = async () => {
  return prisma.user.findMany({
    where: { role: "USER" },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      middleName: true,
      birthDate: true,
      phone: true,
      email: true,
      createdAt: true,
    },
    orderBy: { lastName: "asc" },
  });
};

export const createPatient = async (data) => {
  const existingUser = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (existingUser) {
    const error = new Error("Пользователь с таким email уже существует");
    error.status = 409;
    throw error;
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  return prisma.user.create({
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      middleName: data.middleName || null,
      birthDate: new Date(data.birthDate),
      phone: data.phone,
      email: data.email,
      passwordHash,
      role: "USER",
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      middleName: true,
      birthDate: true,
      phone: true,
      email: true,
      role: true,
    },
  });
};

export const getAppointments = async () => {
  return prisma.appointment.findMany({
    where: { trashedAt: null },
    select: {
      id: true,
      appointmentDate: true,
      duration: true,
      reason: true,
      status: true,
      patientFirstName: true,
      patientLastName: true,
      patientMiddleName: true,
      patientPhone: true,
      patient: {
        select: {
          id: true,
          email: true,
        },
      },
      doctor: {
        select: {
          id: true,
          user: {
            select: {
              firstName: true,
              lastName: true,
              middleName: true,
            },
          },
          specialty: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: { appointmentDate: "asc" },
  });
};
