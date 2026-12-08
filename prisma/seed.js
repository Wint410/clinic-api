
import "dotenv/config";
import bcrypt from "bcryptjs";
import prisma from "../config/prisma.js";

const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;

if (!adminEmail || !adminPassword || adminPassword.length < 12) {
  throw new Error("Укажите ADMIN_EMAIL и ADMIN_PASSWORD (не менее 12 символов) в .env");
}

const passwordHash = await bcrypt.hash(adminPassword, 10);

await prisma.user.upsert({
  where: { email: adminEmail },
  update: {},
  create: {
    firstName: "Администратор",
    lastName: "Клиники",
    birthDate: new Date("1990-01-01"),
    phone: "+77000000000",
    email: adminEmail,
    passwordHash,
    role: "ADMIN",
  },
});

console.log("Администратор создан");

await prisma.$disconnect();
