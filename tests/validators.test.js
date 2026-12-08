import test from "node:test";
import assert from "node:assert/strict";
import { registerSchema, loginSchema } from "../validators/auth.validator.js";
import { patientSchema } from "../validators/admin.validator.js";
import { doctorSchema, doctorUpdateSchema } from "../validators/doctor.validator.js";
import {
  appointmentSchema,
  appointmentStatusSchema,
  appointmentRescheduleSchema,
  appointmentUpdateSchema,
} from "../validators/appointment.validator.js";
import { scheduleTemplateSchema, scheduleUpdateSchema } from "../validators/schedule.validator.js";
import { referralBookingSchema } from "../validators/referral.validator.js";

const uuid = "b7f3d4a0-7f1e-4b7a-8a1f-0e9d6d8f1234";

test("регистрация принимает корректные данные пациента", () => {
  const result = registerSchema.safeParse({
    firstName: "Иван",
    lastName: "Иванов",
    birthDate: "2000-01-01",
    phone: "+77001234567",
    email: " IVAN@EXAMPLE.KZ ",
    password: "StrongPass123",
  });
  assert.equal(result.success, true);
  assert.equal(result.data.email, "ivan@example.kz");
});

test("публичная регистрация не позволяет назначить себе роль admin", () => {
  const result = registerSchema.safeParse({
    firstName: "Иван",
    lastName: "Иванов",
    birthDate: "2000-01-01",
    phone: "+77001234567",
    email: "ivan@example.kz",
    password: "StrongPass123",
    role: "ADMIN",
  });
  assert.equal(result.success, true);
  assert.equal(Object.hasOwn(result.data, "role"), false);
});

test("вход требует корректный email и непустой пароль", () => {
  assert.equal(loginSchema.safeParse({ email: "a@b.kz", password: "x" }).success, true);
  assert.equal(loginSchema.safeParse({ email: "wrong", password: "x" }).success, false);
});

test("администратор создаёт пациента без ИИН", () => {
  const patient = {
    firstName: "Иван",
    lastName: "Иванов",
    birthDate: "2000-01-01",
    phone: "+77001234567",
    email: "ivan@example.kz",
    password: "StrongPass123",
  };
  assert.equal(patientSchema.safeParse(patient).success, true);
  assert.equal(patientSchema.safeParse({ ...patient, iin: "001010123456" }).success, true);
  assert.equal(Object.hasOwn(patientSchema.parse(patient), "iin"), false);
});

test("создание врача проверяет специальность, пароль и длительность приёма", () => {
  const base = {
    firstName: "Пётр",
    lastName: "Петров",
    birthDate: "1985-04-20",
    phone: "+77001112233",
    email: "doctor@example.kz",
    password: "StrongPass123",
    specialtyId: uuid,
    appointmentDuration: "30",
  };
  assert.equal(doctorSchema.safeParse(base).success, true);
  assert.equal(doctorSchema.safeParse({ ...base, appointmentDuration: "7" }).success, false);
  assert.equal(doctorSchema.safeParse({ ...base, password: "short" }).success, false);
});

test("редактирование врача принимает только допустимые статусы и длительность", () => {
  assert.equal(doctorUpdateSchema.safeParse({ employmentStatus: "ACTIVE" }).success, true);
  assert.equal(doctorUpdateSchema.safeParse({ employmentStatus: "FIRED" }).success, false);
  assert.equal(doctorUpdateSchema.safeParse({ appointmentDuration: "45" }).success, true);
  const normalized = doctorUpdateSchema.safeParse({ email: " DOCTOR@EXAMPLE.KZ " });
  assert.equal(normalized.success, true);
  assert.equal(normalized.data.email, "doctor@example.kz");
});

test("причина обращения ограничена 500 символами", () => {
  const base = { doctorId: uuid, appointmentDate: "2027-01-01T10:00:00.000Z" };
  assert.equal(appointmentSchema.safeParse({ ...base, reason: "Консультация" }).success, true);
  assert.equal(appointmentSchema.safeParse({ ...base, reason: "x".repeat(501) }).success, false);
});

test("статус записи можно изменить только на завершение или неявку", () => {
  assert.equal(appointmentStatusSchema.safeParse({ status: "COMPLETED" }).success, true);
  assert.equal(appointmentStatusSchema.safeParse({ status: "CANCELLED" }).success, false);
});

test("перенос записи требует дату со временем и часовым поясом", () => {
  assert.equal(appointmentRescheduleSchema.safeParse({ appointmentDate: "2027-01-01T10:00:00+05:00" }).success, true);
  assert.equal(appointmentRescheduleSchema.safeParse({ appointmentDate: "2027-01-01" }).success, false);
});

test("административное изменение записи требует хотя бы одно поле", () => {
  assert.equal(appointmentUpdateSchema.safeParse({ reason: "Повторный приём" }).success, true);
  assert.equal(appointmentUpdateSchema.safeParse({}).success, false);
});

test("шаблон расписания требует рабочие дни и корректный диапазон времени", () => {
  const valid = { days: [1, 2, 3, 4, 5], startTime: "09:00", endTime: "17:00", replaceExisting: false };
  assert.equal(scheduleTemplateSchema.safeParse(valid).success, true);
  assert.equal(scheduleTemplateSchema.safeParse({ ...valid, endTime: "08:00" }).success, false);
  assert.equal(scheduleTemplateSchema.safeParse({ ...valid, days: [] }).success, false);
  assert.equal(scheduleUpdateSchema.safeParse({}).success, false);
  assert.equal(scheduleUpdateSchema.safeParse({ startTime: "10:00" }).success, true);
});

test("направление требует пациента, целевого врача, слот и причину", () => {
  const valid = {
    patientId: uuid,
    targetDoctorId: "c8f4d5b1-8f2e-4c8b-9b2f-1f0e7e9a2345",
    appointmentDate: "2027-01-01T10:00:00+05:00",
    reason: "Консультация кардиолога",
  };
  assert.equal(referralBookingSchema.safeParse(valid).success, true);
  assert.equal(referralBookingSchema.safeParse({ ...valid, reason: "x" }).success, false);
});

test("специальность поддерживает изменение активности и очистку описания", async () => {
  const { specialtySchema } = await import("../validators/specialty.validator.js");
  const updateSchema = specialtySchema.partial();
  assert.equal(updateSchema.safeParse({ isActive: true }).success, true);
  assert.equal(updateSchema.safeParse({ description: null }).success, true);
  assert.equal(specialtySchema.safeParse({ name: "Кардиология" }).success, true);
});
