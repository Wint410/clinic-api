import prisma from "../config/prisma.js";
import bcrypt from "bcryptjs";

const doctorSelect = {
  id: true,
  photoUrl: true,
  employmentStatus: true,
  appointmentDuration: true,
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
      description: true,
      isActive: true,
    },
  },
};

const adminDoctorSelect = {
  ...doctorSelect,
  specialtyId: true,
  specialty: {
    select: {
      id: true,
      name: true,
      description: true,
      isActive: true,
    },
  },
  userId: true,
  user: {
    select: {
      firstName: true,
      lastName: true,
      middleName: true,
      birthDate: true,
      phone: true,
      email: true,
    },
  },
};

export const getAll = async () => {
  return prisma.doctor.findMany({
    select: doctorSelect,
    orderBy: { user: { lastName: "asc" } },
  });
};

export const getAllForAdmin = async () => {
  return prisma.doctor.findMany({
    select: adminDoctorSelect,
    orderBy: { user: { lastName: "asc" } },
  });
};

export const getById = async (id) => {
  const doctor = await prisma.doctor.findUnique({
    where: { id },
    select: doctorSelect,
  });

  if (!doctor) {
    const error = new Error("Врач не найден");
    error.status = 404;
    throw error;
  }

  return doctor;
};

export const getAdminById = async (id) => {
  const doctor = await prisma.doctor.findUnique({
    where: { id },
    select: adminDoctorSelect,
  });

  if (!doctor) {
    const error = new Error("Врач не найден");
    error.status = 404;
    throw error;
  }

  return doctor;
};

export const create = async (data) => {
  const existingUser = await prisma.user.findUnique({
    where: { email: data.email },
  });

  if (existingUser) {
    const error = new Error("Пользователь с таким email уже существует");
    error.status = 409;
    throw error;
  }

  const specialty = await prisma.specialty.findUnique({
    where: { id: data.specialtyId },
  });

  if (!specialty || !specialty.isActive) {
    const error = new Error("Специальность не найдена или неактивна");
    error.status = 400;
    throw error;
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        middleName: data.middleName || null,
        birthDate: new Date(data.birthDate),
        phone: data.phone,
        email: data.email,
        passwordHash,
        role: "DOCTOR",
      },
      select: { id: true },
    });

    return tx.doctor.create({
      data: {
        userId: user.id,
        specialtyId: data.specialtyId,
        photoUrl: data.photoUrl || null,
        appointmentDuration: data.appointmentDuration || 20,
      },
      select: adminDoctorSelect,
    });
  });
};

export const update = async (id, data) => {
  const existingDoctor = await getAdminById(id);

  if (data.specialtyId && data.specialtyId !== existingDoctor.specialtyId) {
    const specialty = await prisma.specialty.findUnique({
      where: { id: data.specialtyId },
    });

    if (!specialty || !specialty.isActive) {
      const error = new Error("Специальность не найдена или неактивна");
      error.status = 400;
      throw error;
    }
  }

  if (data.email && data.email !== existingDoctor.user.email) {
    const existingUser = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (existingUser) {
      const error = new Error("Пользователь с таким email уже существует");
      error.status = 409;
      throw error;
    }
  }

  const userData = {};
  for (const field of ["firstName", "lastName", "middleName", "birthDate", "phone", "email"]) {
    if (data[field] !== undefined) {
      userData[field] = field === "birthDate"
        ? new Date(data[field])
        : field === "middleName" && data[field] === ""
          ? null
          : data[field];
    }
  }

  return prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: existingDoctor.userId },
        data: userData,
      });
    }

    return tx.doctor.update({
      where: { id },
      data: {
        specialtyId: data.specialtyId,
        photoUrl: data.photoUrl,
        employmentStatus: data.employmentStatus,
        appointmentDuration: data.appointmentDuration,
      },
      select: adminDoctorSelect,
    });
  });
};
