const API_URL = "/api";

export const apiRequest = async (endpoint, options = {}) => {
  const token = localStorage.getItem("clinic-token");

  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(!isFormData && { "Content-Type": "application/json" }),
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Произошла ошибка");
  }

  return data;
};

const post = (endpoint, data) =>
  apiRequest(endpoint, {
    method: "POST",
    body: JSON.stringify(data),
  });

const patch = (endpoint, data) =>
  apiRequest(endpoint, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

export const login = (email, password) =>
  post("/auth/login", { email, password });

export const register = (userData) => post("/auth/register", userData);

export const getProfile = () => apiRequest("/auth/profile");

export const getDoctors = () => apiRequest("/doctors");

export const getAdminDoctors = () => apiRequest("/doctors/admin");

export const createDoctor = (data) =>
  apiRequest("/doctors", {
    method: "POST",
    body: data,
  });

export const updateDoctor = (id, data) =>
  apiRequest(`/doctors/${id}`, {
    method: "PATCH",
    body: data,
  });

export const getSpecialties = () => apiRequest("/specialties");

export const getAdminSpecialties = () => apiRequest("/specialties/admin");

export const createSpecialty = (data) => post("/specialties", data);

export const updateSpecialty = (id, data) => patch(`/specialties/${id}`, data);

export const deleteSpecialty = (id) =>
  apiRequest(`/specialties/${id}`, { method: "DELETE" });

export const getPatients = () => apiRequest("/admin/patients");

export const createPatient = (data) => post("/admin/patients", data);

export const getAllAppointments = () => apiRequest("/admin/appointments");

export const getMyAppointments = () => apiRequest("/appointments/my");

export const getDoctorAppointments = () => apiRequest("/appointments/doctor");

export const setDoctorEmploymentStatus = (id, employmentStatus) =>
  patch(`/doctors/${id}`, { employmentStatus });

export const getAvailableSlots = (doctorId, date) => {
  const params = new URLSearchParams({ doctorId, date });
  return apiRequest(`/appointments/available?${params}`);
};

export const getAvailableSlotsRange = (doctorId, from, days = 60) => {
  const params = new URLSearchParams({ doctorId, from, days: String(days) });
  return apiRequest(`/appointments/available-range?${params}`);
};

export const createAppointment = (data) => post("/appointments", data);
export const rescheduleAppointment = (id, appointmentDate) =>
  patch(`/appointments/${id}/reschedule`, { appointmentDate });

export const cancelAppointment = (id) => patch(`/appointments/${id}/cancel`);

export const updateAppointmentStatus = (id, status) =>
  patch(`/appointments/${id}/status`, { status });

export const moveAppointmentToTrash = (id) =>
  patch(`/appointments/${id}/trash`);

export const getAppointmentTrash = () => apiRequest("/appointments/trash");

export const restoreAppointment = (id) => patch(`/appointments/${id}/restore`);

export const permanentlyDeleteAppointment = (id) =>
  apiRequest(`/appointments/${id}/permanent`, { method: "DELETE" });

export const createDoctorScheduleTemplate = (doctorId, data) =>
  post(`/schedules/doctor/${doctorId}/template`, data);

export const getNotifications = () => apiRequest("/notifications");
export const markNotificationRead = (id) => patch(`/notifications/${id}/read`);
export const markAllNotificationsRead = () => patch("/notifications/read-all");
export const createReferralBooking = (data) => post("/referrals", data);
export const getMyReferrals = () => apiRequest("/referrals/my");

export const getDoctorSchedules = (doctorId) =>
  apiRequest(`/schedules/doctor/${doctorId}`);

export const createDoctorSchedule = (doctorId, data) =>
  post(`/schedules/doctor/${doctorId}`, data);

export const updateDoctorSchedule = (id, data) =>
  patch(`/schedules/${id}`, data);

export const deleteDoctorSchedule = (id) =>
  apiRequest(`/schedules/${id}`, { method: "DELETE" });

export const getScheduleExceptions = (doctorId) =>
  apiRequest(`/schedule-exceptions/doctor/${doctorId}`);

export const createScheduleException = (doctorId, data) =>
  post(`/schedule-exceptions/doctor/${doctorId}`, data);

export const deleteScheduleException = (id) =>
  apiRequest(`/schedule-exceptions/${id}`, { method: "DELETE" });
