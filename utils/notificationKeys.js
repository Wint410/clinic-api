export const buildReminderDedupeKey = (appointmentId, userId, appointmentDate) => {
  const timestamp = new Date(appointmentDate).toISOString();
  return `${appointmentId}:${timestamp}:${userId}:APPOINTMENT_REMINDER`;
};
