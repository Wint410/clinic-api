
import prisma from "../config/prisma.js";

export const getAll = async () => {
  return prisma.specialty.findMany({
    select: { name: true, description: true, isActive: true },
    orderBy: { name: "asc" },
  });
};

export const getAllForAdmin = async () => {
  return prisma.specialty.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
};

const findById = async (id) => {
  const specialty = await prisma.specialty.findUnique({ where: { id } });
  if (!specialty) {
    const error = new Error("Специальность не найдена");
    error.status = 404;
    throw error;
  }
  return specialty;
};

export const getById = async (id, userId, role) => {
  if (role !== "ADMIN") {
    const doctor = await prisma.doctor.findUnique({
      where: { userId },
      select: { specialtyId: true },
    });
    if (!doctor) {
      const error = new Error("Профиль врача не найден");
      error.status = 404;
      throw error;
    }
    if (doctor.specialtyId !== id) {
      const error = new Error("Доступ разрешён только к собственной специальности");
      error.status = 403;
      throw error;
    }
  }

  return findById(id);
};

export const create = async (data) => {
  return prisma.specialty.create({
    data,
  });
};

export const update = async (id, data) => {
  await findById(id);

  return prisma.specialty.update({
    where: { id },
    data,
  });
};

export const remove = async (id) => {
  await findById(id);

  const doctorsCount = await prisma.doctor.count({ where: { specialtyId: id } });
  if (doctorsCount > 0) {
    const error = new Error(
      "Нельзя удалить специальность, пока к ней привязаны врачи. Сначала измените специальность этих врачей или деактивируйте специальность.",
    );
    error.status = 409;
    throw error;
  }

  return prisma.specialty.delete({ where: { id } });
};
