import prisma from "./prisma.js";

try {
  await prisma.$connect();
  console.log("Подключение к PostgreSQL успешно");
} catch (error) {
  console.error("Ошибка подключения:", error.message);
} finally {
  await prisma.$disconnect();
}