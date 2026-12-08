import "./theme.js";

import {
  getProfile,
  getDoctors,
  getAdminDoctors,
  createDoctor,
  updateDoctor,
  getAdminSpecialties,
  createSpecialty,
  updateSpecialty,
  deleteSpecialty,
  getPatients,
  createPatient,
  getAllAppointments,
  getMyAppointments,
  getDoctorAppointments,
  getAvailableSlots,
  createAppointment,
  cancelAppointment,
  updateAppointmentStatus,
  moveAppointmentToTrash,
  getAppointmentTrash,
  restoreAppointment,
  permanentlyDeleteAppointment,
  rescheduleAppointment,
  getAvailableSlotsRange,
  setDoctorEmploymentStatus,
  getNotifications,
  getMyReferrals,
  markNotificationRead,
  markAllNotificationsRead,
  createDoctorScheduleTemplate,
  updateDoctorSchedule,
  createReferralBooking,
  getDoctorSchedules,
  createDoctorSchedule,
  deleteDoctorSchedule,
  getScheduleExceptions,
  createScheduleException,
  deleteScheduleException,
} from "./api.js";

const welcome = document.getElementById("welcome");
const roleElement = document.getElementById("role");
const profileElement = document.getElementById("profile");
const actionsElement = document.getElementById("dashboardActions");

const roles = {
  ADMIN: "Администратор",
  DOCTOR: "Врач",
  USER: "Пациент",
};

const statusLabels = {
  BOOKED: "Запланирована",
  CANCELLED: "Отменена",
  COMPLETED: "Завершена",
  NO_SHOW: "Неявка",
};

const employmentLabels = {
  ACTIVE: "Работает",
  ON_LEAVE: "В отпуске",
  INACTIVE: "Неактивен",
};

const weekdays = [
  "Воскресенье",
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
];

let currentDoctors = [];
let currentSpecialties = [];
let selectedDoctorId = "";
let selectedSlot = null;
let currentSlots = [];

const escapeHTML = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

const CLINIC_TIME_ZONE = "Asia/Almaty";

const clinicDateParts = (value = new Date()) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: CLINIC_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(value)
      .map((part) => [part.type, part.value]),
  );

const clinicDateString = (value = new Date()) => {
  const parts = clinicDateParts(value);
  return `${parts.year}-${parts.month}-${parts.day}`;
};

const formatClinicDateHeading = (date) =>
  new Date(`${date}T12:00:00.000Z`).toLocaleDateString("ru-RU", {
    dateStyle: "full",
    timeZone: CLINIC_TIME_ZONE,
  });

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: CLINIC_TIME_ZONE,
  });
};

const formatDateOnly = (value) => {
  if (!value) return "—";
  const date = String(value).slice(0, 10);
  return new Date(`${date}T12:00:00.000Z`).toLocaleDateString("ru-RU", {
    timeZone: CLINIC_TIME_ZONE,
  });
};

const getDoctorName = (doctor) => {
  const user = doctor?.user || {};

  return (
    [user.lastName, user.firstName, user.middleName]
      .filter(Boolean)
      .join(" ") || "Врач"
  );
};

const getPatientName = (appointment) =>
  [
    appointment.patientLastName,
    appointment.patientFirstName,
    appointment.patientMiddleName,
  ]
    .filter(Boolean)
    .join(" ");

const getAge = (birthDate) => {
  if (!birthDate) return "—";

  const [birthYear, birthMonth, birthDay] = String(birthDate)
    .slice(0, 10)
    .split("-")
    .map(Number);
  const today = clinicDateParts();
  let age = Number(today.year) - birthYear;

  if (
    Number(today.month) < birthMonth ||
    (Number(today.month) === birthMonth && Number(today.day) < birthDay)
  ) {
    age -= 1;
  }

  return age;
};

const showError = (container, error) => {
  container.innerHTML = `
    <p class="error-message">${escapeHTML(error.message)}</p>
  `;
};

const attachTextFilter = (
  container,
  listSelector,
  placeholder = "Поиск...",
) => {
  const list = container.querySelector(listSelector);
  if (!list) return;

  const wrapper = document.createElement("div");
  wrapper.className = "list-filter-controls";

  const searchLabel = document.createElement("label");
  searchLabel.className = "list-search";
  searchLabel.textContent = placeholder;

  const input = document.createElement("input");
  input.type = "search";
  input.placeholder = "Имя, email или другие данные";
  input.setAttribute("aria-label", placeholder);
  searchLabel.append(input);
  wrapper.append(searchLabel);

  const cards = [
    ...list.querySelectorAll(":scope > .data-card, :scope > .doctor-card"),
  ];
  const getPriority = (card) => {
    const status = card.querySelector(".status")?.textContent.trim() || "";
    const priorities = {
      Запланирована: 0,
      Работает: 0,
      Завершена: 2,
      Неявка: 3,
      Отменена: 4,
      "В отпуске": 1,
      Неактивен: 2,
    };
    return priorities[status] ?? 5;
  };
  cards.sort((a, b) => {
    const priorityDifference = getPriority(a) - getPriority(b);
    if (priorityDifference) return priorityDifference;
    const aDate = a.dataset.filterDate || "";
    const bDate = b.dataset.filterDate || "";
    if (aDate && bDate && aDate !== bDate) return aDate.localeCompare(bDate);
    return a.textContent.localeCompare(b.textContent, "ru-RU");
  });
  cards.forEach((card) => list.append(card));
  const hasDates = cards.some((card) => card.dataset.filterDate);
  let dateFrom = null;
  let dateTo = null;

  if (hasDates) {
    const dateLabel = document.createElement("label");
    dateLabel.className = "list-date-filter";
    dateLabel.textContent = "С даты";
    dateFrom = document.createElement("input");
    dateFrom.type = "date";
    dateFrom.setAttribute("aria-label", "Начальная дата");
    dateLabel.append(dateFrom);
    const endLabel = document.createElement("label");
    endLabel.className = "list-date-filter";
    endLabel.textContent = "По дату";
    dateTo = document.createElement("input");
    dateTo.type = "date";
    dateTo.setAttribute("aria-label", "Конечная дата");
    endLabel.append(dateTo);
    wrapper.append(dateLabel, endLabel);
  }

  const statuses = [
    ...new Set(
      cards
        .map((card) => card.querySelector(".status")?.textContent.trim())
        .filter(Boolean),
    ),
  ];
  let statusSelect = null;

  if (statuses.length > 0) {
    const statusLabel = document.createElement("label");
    statusLabel.className = "list-status-filter";
    statusLabel.textContent = "Статус";
    statusSelect = document.createElement("select");
    statusSelect.innerHTML = '<option value="">Все статусы</option>';
    statuses.forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      statusSelect.append(option);
    });
    statusLabel.append(statusSelect);
    wrapper.append(statusLabel);
  }

  list.before(wrapper);

  const applyFilters = () => {
    const query = input.value.trim().toLocaleLowerCase("ru-RU");
    const selectedStatus = statusSelect?.value || "";

    cards.forEach((card) => {
      const searchableCard = card.cloneNode(true);
      searchableCard
        .querySelectorAll(".search-exclude")
        .forEach((element) => element.remove());
      searchableCard.querySelectorAll("p").forEach((paragraph) => {
        if (paragraph.textContent.trim().startsWith("Телефон:"))
          paragraph.remove();
      });
      const inputValues = [
        ...card.querySelectorAll("input:not([type=tel]), select, textarea"),
      ]
        .map((field) => field.value || "")
        .join(" ");
      const searchableText =
        `${searchableCard.textContent} ${inputValues}`.toLocaleLowerCase(
          "ru-RU",
        );
      const matchesText = searchableText.includes(query);
      const cardStatus =
        card.querySelector(".status")?.textContent.trim() || "";
      const matchesStatus = !selectedStatus || cardStatus === selectedStatus;
      const cardDate = card.dataset.filterDate || "";
      const matchesDateFrom =
        !dateFrom?.value || (cardDate && cardDate >= dateFrom.value);
      const matchesDateTo =
        !dateTo?.value || (cardDate && cardDate <= dateTo.value);
      card.classList.toggle(
        "filter-hidden",
        !(matchesText && matchesStatus && matchesDateFrom && matchesDateTo),
      );
    });

    let empty = list.querySelector(":scope > .filter-empty");
    const visible = cards.some(
      (card) => !card.classList.contains("filter-hidden"),
    );

    if (
      !visible &&
      (query || selectedStatus || dateFrom?.value || dateTo?.value)
    ) {
      if (!empty) {
        empty = document.createElement("p");
        empty.className = "empty-state filter-empty";
        empty.textContent = "По выбранным условиям ничего не найдено.";
        list.append(empty);
      }
    } else {
      empty?.remove();
    }
  };

  input.addEventListener("input", applyFilters);
  statusSelect?.addEventListener("change", applyFilters);
  dateFrom?.addEventListener("change", applyFilters);
  dateTo?.addEventListener("change", applyFilters);
};

const showMessage = (container, message) => {
  container.innerHTML = `
    <p class="success-message">${escapeHTML(message)}</p>
  `;
};

const todayString = () => clinicDateString();

const doctorOptions = (doctors) =>
  [...doctors]
    .sort((a, b) => {
      const order = { ACTIVE: 0, ON_LEAVE: 1, INACTIVE: 2 };
      return (
        (order[a.employmentStatus] ?? 3) - (order[b.employmentStatus] ?? 3) ||
        getDoctorName(a).localeCompare(getDoctorName(b), "ru-RU")
      );
    })
    .map(
      (doctor) => `
    <option value="${escapeHTML(doctor.id)}">
      ${escapeHTML(getDoctorName(doctor))}
      — ${escapeHTML(doctor.specialty?.name || "Без специальности")}
    </option>
  `,
    )
    .join("");

const renderProfile = (user) => {
  profileElement.innerHTML = `
    ${user.doctor?.photoUrl ? `<div class="profile-doctor-photo"><img src="${escapeHTML(user.doctor.photoUrl)}" alt="Ваша фотография"></div>` : ""}
    <p><strong>Имя</strong>${escapeHTML(user.firstName)}</p>
    <p><strong>Фамилия</strong>${escapeHTML(user.lastName)}</p>
    <p><strong>Отчество</strong>${escapeHTML(user.middleName || "—")}</p>
    <p><strong>Дата рождения</strong>${formatDateOnly(user.birthDate)}</p>
    <p><strong>Телефон</strong>${escapeHTML(user.phone)}</p>
    <p><strong>Email</strong>${escapeHTML(user.email)}</p>
    <section class="profile-notifications" id="notificationsPanel">
      <div class="section-heading"><h3>Уведомления</h3></div>
      <p>Загрузка уведомлений...</p>
    </section>
  `;
  loadNotifications();
};

const loadNotifications = async () => {
  const panel = document.getElementById("notificationsPanel");
  if (!panel) return;
  try {
    const notifications = await getNotifications();
    const unread = notifications.filter((item) => !item.readAt).length;
    panel.innerHTML = `
      <div class="section-heading">
        <h3>Уведомления${unread ? ` (${unread} новых)` : ""}</h3>
        ${unread ? '<button type="button" class="secondary-button" id="readAllNotifications">Отметить все прочитанными</button>' : ""}
      </div>
      <div class="notification-list">
        ${
          notifications.length
            ? notifications
                .map(
                  (item) => `
          <article class="notification-item ${item.readAt ? "is-read" : "is-unread"}">
            <div><strong>${escapeHTML(item.title)}</strong><p>${escapeHTML(item.message)}</p><small>${formatDate(item.createdAt)}</small></div>
            ${!item.readAt ? `<button type="button" class="secondary-button" data-read-notification="${escapeHTML(item.id)}">Прочитано</button>` : ""}
          </article>
        `,
                )
                .join("")
            : '<p class="empty-state">Уведомлений пока нет.</p>'
        }
      </div>
    `;
    panel.querySelectorAll("[data-read-notification]").forEach((button) => {
      button.addEventListener("click", async () => {
        await markNotificationRead(button.dataset.readNotification);
        await loadNotifications();
      });
    });
    panel
      .querySelector("#readAllNotifications")
      ?.addEventListener("click", async () => {
        await markAllNotificationsRead();
        await loadNotifications();
      });
  } catch (error) {
    panel.innerHTML = `<p class="error-message">${escapeHTML(error.message)}</p>`;
  }
};

// АДМИНИСТРАТОР

const adminSections = {
  appointments: "Записи",
  patients: "Пациенты",
  doctors: "Врачи",
  specialties: "Специальности",
  schedules: "Расписание",
};

const renderAdminPanel = () => {
  actionsElement.innerHTML = `
    <h2>Панель администратора</h2>

    <nav class="admin-navigation">
      ${Object.entries(adminSections)
        .map(
          ([key, title], index) => `
        <button
          type="button"
          class="admin-nav-button ${index === 0 ? "active" : ""}"
          data-section="${key}"
        >
          ${title}
        </button>
      `,
        )
        .join("")}
    </nav>

    <div class="admin-section" id="adminSection"></div>
  `;

  const buttons = actionsElement.querySelectorAll(".admin-nav-button");
  const section = document.getElementById("adminSection");

  buttons.forEach((button) => {
    button.addEventListener("click", async () => {
      buttons.forEach((item) => item.classList.remove("active"));
      button.classList.add("active");

      await renderAdminSection(button.dataset.section, section);
    });
  });

  renderAdminSection("appointments", section);
};

const renderAdminSection = async (key, section) => {
  section.innerHTML = `<p>Загрузка...</p>`;

  try {
    if (key === "appointments") {
      await renderAdminAppointments(section);
    }

    if (key === "patients") {
      await renderPatients(section);
    }

    if (key === "doctors") {
      await renderAdminDoctors(section);
    }

    if (key === "specialties") {
      await renderSpecialties(section);
    }

    if (key === "schedules") {
      await renderSchedules(section);
    }
  } catch (error) {
    showError(section, error);
  }
};

const renderAdminAppointments = async (section) => {
  const appointments = await getAllAppointments();

  section.innerHTML = `
    <div class="section-heading">
      <div>
        <h3>Записи клиники</h3>
        <p>Всего записей: ${appointments.length}</p>
      </div>
      <button type="button" class="secondary-button" id="showTrash">
        Корзина
      </button>
    </div>

    <div class="appointment-list">
      ${
        appointments.length
          ? appointments
              .map(
                (item) => `
        <article class="data-card" data-filter-date="${clinicDateString(new Date(item.appointmentDate))}">
          <div class="data-card-main">
            <h4>${escapeHTML(getPatientName(item))}</h4>
            <p>Врач: ${escapeHTML(getDoctorName(item.doctor))}</p>
            <p>Специальность: ${escapeHTML(item.doctor?.specialty?.name || "—")}</p>
            <p>Телефон: ${escapeHTML(item.patientPhone)}</p>
            <p>Email: ${escapeHTML(item.patient?.email || "—")}</p>
            <p>Дата: ${formatDate(item.appointmentDate)}</p>
            <p>Причина: ${escapeHTML(item.reason || "Не указана")}</p>
          </div>

          <div class="data-card-actions">
            <span class="status status-${item.status.toLowerCase()}">
              ${statusLabels[item.status] || item.status}
            </span>
            <button
              type="button"
              class="danger-button"
              data-action="trash"
              data-id="${escapeHTML(item.id)}"
            >
              В корзину
            </button>
          </div>
        </article>
      `,
              )
              .join("")
          : `<p class="empty-state">Записей пока нет.</p>`
      }
    </div>
  `;

  attachTextFilter(section, ".appointment-list", "Поиск по записям");

  section.querySelectorAll('[data-action="trash"]').forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("Переместить запись в корзину?")) return;

      try {
        await moveAppointmentToTrash(button.dataset.id);
        await renderAdminAppointments(section);
      } catch (error) {
        alert(error.message);
      }
    });
  });

  section.querySelector("#showTrash").addEventListener("click", () => {
    renderTrash(section);
  });
};

const renderTrash = async (section) => {
  section.innerHTML = `<p>Загрузка корзины...</p>`;

  try {
    const appointments = await getAppointmentTrash();

    section.innerHTML = `
      <div class="section-heading">
        <div>
          <h3>Корзина записей</h3>
          <p>Записи автоматически удаляются через 30 дней.</p>
        </div>
        <button type="button" class="secondary-button" id="backToAppointments">
          Назад
        </button>
      </div>

      <div class="appointment-list">
        ${
          appointments.length
            ? appointments
                .map(
                  (item) => `
          <article class="data-card" data-filter-date="${clinicDateString(new Date(item.appointmentDate))}">
            <div class="data-card-main">
              <h4>${escapeHTML(getPatientName(item))}</h4>
              <p>Врач: ${escapeHTML(getDoctorName(item.doctor))}</p>
              <p>Дата приёма: ${formatDate(item.appointmentDate)}</p>
              <span class="status status-${item.status.toLowerCase()}">${statusLabels[item.status] || item.status}</span>
              <p>В корзине с: ${formatDate(item.trashedAt)}</p>
            </div>

            <div class="data-card-actions">
              <button
                type="button"
                class="secondary-button"
                data-action="restore"
                data-id="${escapeHTML(item.id)}"
              >
                Восстановить
              </button>
              <button
                type="button"
                class="danger-button"
                data-action="permanent"
                data-id="${escapeHTML(item.id)}"
              >
                Удалить навсегда
              </button>
            </div>
          </article>
        `,
                )
                .join("")
            : `<p class="empty-state">Корзина пуста.</p>`
        }
      </div>
    `;

    section
      .querySelector("#backToAppointments")
      .addEventListener("click", () => {
        renderAdminAppointments(section);
      });

    section.querySelectorAll('[data-action="restore"]').forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          await restoreAppointment(button.dataset.id);
          await renderTrash(section);
        } catch (error) {
          alert(error.message);
        }
      });
    });

    section.querySelectorAll('[data-action="permanent"]').forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Удалить запись без возможности восстановления?")) return;

        try {
          await permanentlyDeleteAppointment(button.dataset.id);
          await renderTrash(section);
        } catch (error) {
          alert(error.message);
        }
      });
    });
  } catch (error) {
    showError(section, error);
  }
};

const attachPasswordVisibility = (root) => {
  root.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = button.closest(".password-wrapper").querySelector("input");
      const isHidden = input.type === "password";
      input.type = isHidden ? "text" : "password";
      button.setAttribute(
        "aria-label",
        isHidden ? "Скрыть пароль" : "Показать пароль",
      );
      button.innerHTML = isHidden
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18"/><path d="M10.584 10.587a2 2 0 0 0 2.828 2.828"/><path d="M9.363 5.365A9.77 9.77 0 0 1 12 5c6.4 0 10 7 10 7a13.2 13.2 0 0 1-3.2 3.9"/><path d="M6.61 6.61C3.6 8.4 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    });
  });
};

const renderPatients = async (section) => {
  const patients = await getPatients();

  section.innerHTML = `
    <div class="section-heading">
      <div>
        <h3>Пациенты</h3>
        <p>Зарегистрировано пациентов: ${patients.length}</p>
      </div>
    </div>

    <form id="patientForm" class="data-form">
      <h3>Добавить пациента</h3>

      <div class="form-grid">
        <label>Имя
          <input name="firstName" minlength="2" required>
        </label>

        <label>Фамилия
          <input name="lastName" minlength="2" required>
        </label>

        <label>Отчество
          <input name="middleName">
        </label>

        <label>Дата рождения
          <input name="birthDate" type="date" required>
        </label>

        <label>Телефон
          <input name="phone" type="tel" minlength="10" required>
        </label>

        <label>Email
          <input name="email" type="email" required>
        </label>

        <label>Пароль
          <div class="password-wrapper">
            <input name="password" type="password" minlength="8" required>
            <button type="button" class="password-toggle" data-password-toggle aria-label="Показать пароль">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
              </svg>
            </button>
          </div>
        </label>
      </div>

      <button class="submit-button" type="submit">Создать пациента</button>
      <div id="patientMessage"></div>
    </form>

    <div class="data-list">
      ${
        patients.length
          ? patients
              .map(
                (patient) => `
        <article class="data-card">
          <div class="data-card-main">
            <h4>${escapeHTML(patient.lastName)} ${escapeHTML(patient.firstName)} ${escapeHTML(patient.middleName || "")}</h4>
            <p>Возраст: ${getAge(patient.birthDate)}</p>
            <p>Дата рождения: ${formatDateOnly(patient.birthDate)}</p>
            <p>Телефон: ${escapeHTML(patient.phone)}</p>
            <p>Email: ${escapeHTML(patient.email)}</p>
          </div>
        </article>
      `,
              )
              .join("")
          : `<p class="empty-state">Пациентов пока нет.</p>`
      }
    </div>
  `;

  attachTextFilter(section, ".data-list", "Поиск пациентов");

  attachPasswordVisibility(section);

  const form = section.querySelector("#patientForm");
  const message = section.querySelector("#patientMessage");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const data = Object.fromEntries(new FormData(form).entries());

    if (!data.middleName) delete data.middleName;

    try {
      await createPatient(data);
      await renderPatients(section);
      alert("Пациент успешно создан.");
    } catch (error) {
      showError(message, error);
    }
  });
};

const renderAdminDoctors = async (section) => {
  const [doctors, specialties] = await Promise.all([
    getAdminDoctors(),
    getAdminSpecialties(),
  ]);

  doctors.sort((a, b) => {
    const order = { ACTIVE: 0, ON_LEAVE: 1, INACTIVE: 2 };
    return (
      (order[a.employmentStatus] ?? 3) - (order[b.employmentStatus] ?? 3) ||
      getDoctorName(a).localeCompare(getDoctorName(b), "ru-RU")
    );
  });
  currentDoctors = doctors;
  currentSpecialties = specialties;

  section.innerHTML = `
    <div class="section-heading">
      <div>
        <h3>Врачи клиники</h3>
        <p>Всего врачей: ${doctors.length}</p>
      </div>
    </div>

    <form id="doctorForm" class="data-form">
      <h3>Добавить врача</h3>

      <div class="form-grid">
        <label>Имя
          <input name="firstName" minlength="2" required>
        </label>

        <label>Фамилия
          <input name="lastName" minlength="2" required>
        </label>

        <label>Отчество
          <input name="middleName">
        </label>

        <label>Дата рождения
          <input name="birthDate" type="date" required>
        </label>

        <label>Телефон
          <input name="phone" type="tel" minlength="10" required>
        </label>

        <label>Email
          <input name="email" type="email" required>
        </label>

        <label>Пароль
          <div class="password-wrapper">
            <input name="password" type="password" minlength="8" required>
            <button type="button" class="password-toggle" data-password-toggle aria-label="Показать пароль">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
              </svg>
            </button>
          </div>
        </label>

        <label>Длительность приёма (минуты)
          <input name="appointmentDuration" type="number" min="10" max="120" step="5" value="20" required>
        </label>

        <label>Специальность
          <select name="specialtyId" required>
            <option value="">Выберите специальность</option>
            ${specialties
              .filter((item) => item.isActive)
              .map(
                (item) => `
              <option value="${escapeHTML(item.id)}">
                ${escapeHTML(item.name)}
              </option>
            `,
              )
              .join("")}
          </select>
        </label>
      </div>

      <div class="doctor-photo-field">
        <label>Фотография врача (PNG или JPG)
          <input
            name="photo"
            type="file"
            accept="image/png,image/jpeg"
            capture="environment"
            data-new-doctor-photo
          >
        </label>
        <div class="doctor-camera-controls">
          <button type="button" class="secondary-button" data-camera-start="new">Открыть камеру</button>
          <button type="button" class="secondary-button hidden" data-camera-take="new">Сделать снимок</button>
          <button type="button" class="secondary-button hidden" data-camera-stop="new">Закрыть камеру</button>
        </div>
        <video class="doctor-camera-video hidden" data-camera-video="new" autoplay playsinline></video>
        <img class="doctor-photo-preview hidden" data-new-doctor-preview alt="Предпросмотр фотографии">
      </div>

      <button class="submit-button" type="submit">Создать врача</button>
      <div id="doctorMessage"></div>
    </form>

    <div class="data-list">
      ${
        doctors.length
          ? doctors
              .map(
                (doctor) => `
        <article class="data-card doctor-admin-card">
          <form class="doctor-edit-form" data-doctor-form="${escapeHTML(doctor.id)}">
            <div class="doctor-edit-heading">
              <div>
                <h4>${escapeHTML(getDoctorName(doctor))}</h4>
                <p>ID врача: ${escapeHTML(doctor.id)}</p>
              </div>
              <div class="doctor-status-actions">
                <span class="status ${doctor.employmentStatus === "ACTIVE" ? "status-completed" : ""}">
                  ${employmentLabels[doctor.employmentStatus] || doctor.employmentStatus}
                </span>
                ${doctor.employmentStatus === "INACTIVE" ? `<button type="button" class="secondary-button" data-reactivate-doctor="${escapeHTML(doctor.id)}">Активировать</button>` : ""}
              </div>
            </div>

            <div class="doctor-photo-field">
              <img
                class="doctor-photo-preview ${doctor.photoUrl ? "" : "hidden"}"
                data-photo-preview="${escapeHTML(doctor.id)}"
                src="${doctor.photoUrl ? escapeHTML(doctor.photoUrl) : ""}"
                data-original-photo="${doctor.photoUrl ? escapeHTML(doctor.photoUrl) : ""}"
                alt="Фотография ${escapeHTML(getDoctorName(doctor))}"
              >
              <label>Изменить фотографию (PNG или JPG)
                <input
                  name="photo"
                  type="file"
                  accept="image/png,image/jpeg"
                  capture="environment"
                  data-photo-input="${escapeHTML(doctor.id)}"
                >
              </label>
              <label class="doctor-remove-photo">
                <input type="checkbox" name="removePhoto" value="true" data-remove-photo="${escapeHTML(doctor.id)}" ${doctor.photoUrl ? "" : "disabled"}>
                Удалить текущую фотографию
              </label>
              <div class="doctor-camera-controls">
                <button type="button" class="secondary-button" data-camera-start="${escapeHTML(doctor.id)}">Открыть камеру</button>
                <button type="button" class="secondary-button hidden" data-camera-take="${escapeHTML(doctor.id)}">Сделать снимок</button>
                <button type="button" class="secondary-button hidden" data-camera-stop="${escapeHTML(doctor.id)}">Закрыть камеру</button>
              </div>
              <video class="doctor-camera-video hidden" data-camera-video="${escapeHTML(doctor.id)}" autoplay playsinline></video>
            </div>

            <div class="form-grid">
              <label>Имя
                <input name="firstName" value="${escapeHTML(doctor.user.firstName)}" minlength="2" required>
              </label>

              <label>Фамилия
                <input name="lastName" value="${escapeHTML(doctor.user.lastName)}" minlength="2" required>
              </label>

              <label>Отчество
                <input name="middleName" value="${escapeHTML(doctor.user.middleName || "")}">
              </label>

              <label>Дата рождения
                <input name="birthDate" type="date" value="${escapeHTML(String(doctor.user.birthDate).slice(0, 10))}" required>
              </label>

              <label>Телефон
                <input name="phone" type="tel" value="${escapeHTML(doctor.user.phone)}" minlength="10" required>
              </label>

              <label>Email
                <input name="email" type="email" value="${escapeHTML(doctor.user.email)}" required>
              </label>

              <label>Длительность приёма (минуты)
                <input name="appointmentDuration" type="number" min="10" max="120" step="5" value="${escapeHTML(doctor.appointmentDuration || 20)}" required>
              </label>

              <label>Специальность
                <select name="specialtyId" required>
                  ${specialties
                    .map(
                      (item) => `
                    <option
                      value="${escapeHTML(item.id)}"
                      ${doctor.specialtyId === item.id ? "selected" : ""}
                      ${!item.isActive && doctor.specialtyId !== item.id ? "disabled" : ""}
                    >
                      ${escapeHTML(item.name)}${item.isActive ? "" : " (неактивна)"}
                    </option>
                  `,
                    )
                    .join("")}
                </select>
              </label>

              <label>Статус работы
                <select name="employmentStatus" required>
                  <option value="ACTIVE" ${doctor.employmentStatus === "ACTIVE" ? "selected" : ""}>Работает</option>
                  <option value="ON_LEAVE" ${doctor.employmentStatus === "ON_LEAVE" ? "selected" : ""}>В отпуске</option>
                  <option value="INACTIVE" ${doctor.employmentStatus === "INACTIVE" ? "selected" : ""}>Неактивен</option>
                </select>
              </label>
            </div>

            <button class="secondary-button" type="submit">Сохранить изменения</button>
            <div class="doctor-edit-message" data-doctor-message="${escapeHTML(doctor.id)}"></div>
          </form>
        </article>
      `,
              )
              .join("")
          : `<p class="empty-state">Врачи пока не добавлены.</p>`
      }
    </div>
  `;

  attachTextFilter(section, ".data-list", "Поиск врачей");
  attachPasswordVisibility(section);

  section.querySelectorAll("[data-reactivate-doctor]").forEach((button) => {
    button.addEventListener("click", async () => {
      const doctorId = button.dataset.reactivateDoctor;
      if (!confirm("Повторно активировать этого врача?")) return;
      button.disabled = true;
      try {
        await setDoctorEmploymentStatus(doctorId, "ACTIVE");
        await renderAdminDoctors(section);
      } catch (error) {
        button.disabled = false;
        alert(error.message);
      }
    });
  });

  const newPhotoInput = section.querySelector("[data-new-doctor-photo]");
  const newPhotoPreview = section.querySelector("[data-new-doctor-preview]");
  const cameraStreams = new Map();

  const stopCamera = (id) => {
    const stream = cameraStreams.get(id);
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      cameraStreams.delete(id);
    }

    const video = section.querySelector(`[data-camera-video="${id}"]`);
    video.srcObject = null;
    video.classList.add("hidden");
    section.querySelector(`[data-camera-take="${id}"]`).classList.add("hidden");
    section.querySelector(`[data-camera-stop="${id}"]`).classList.add("hidden");
    section
      .querySelector(`[data-camera-start="${id}"]`)
      .classList.remove("hidden");
  };

  const stopAllCameras = () => {
    [...cameraStreams.keys()].forEach(stopCamera);
  };

  const startCamera = async (id) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      alert(
        "Браузер не поддерживает доступ к камере. Откройте сайт через localhost или HTTPS.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      cameraStreams.set(id, stream);

      const video = section.querySelector(`[data-camera-video="${id}"]`);
      video.srcObject = stream;
      video.classList.remove("hidden");
      await video.play();

      section
        .querySelector(`[data-camera-start="${id}"]`)
        .classList.add("hidden");
      section
        .querySelector(`[data-camera-take="${id}"]`)
        .classList.remove("hidden");
      section
        .querySelector(`[data-camera-stop="${id}"]`)
        .classList.remove("hidden");
    } catch (error) {
      stopCamera(id);
      alert(
        "Не удалось открыть камеру. Проверьте разрешение браузера и подключение камеры.",
      );
    }
  };

  const takeCameraPhoto = async (id) => {
    const video = section.querySelector(`[data-camera-video="${id}"]`);
    const input =
      id === "new"
        ? newPhotoInput
        : section.querySelector(`[data-photo-input="${id}"]`);

    if (!video.videoWidth || !video.videoHeight) {
      alert("Камера ещё не готова. Попробуйте через секунду.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92),
    );
    if (!blob) {
      alert("Не удалось сделать снимок.");
      return;
    }

    const file = new File([blob], "doctor-photo.jpg", { type: "image/jpeg" });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    stopCamera(id);
  };

  section.querySelectorAll("[data-camera-start]").forEach((button) => {
    button.addEventListener("click", () =>
      startCamera(button.dataset.cameraStart),
    );
  });

  section.querySelectorAll("[data-camera-take]").forEach((button) => {
    button.addEventListener("click", () =>
      takeCameraPhoto(button.dataset.cameraTake),
    );
  });

  section.querySelectorAll("[data-camera-stop]").forEach((button) => {
    button.addEventListener("click", () =>
      stopCamera(button.dataset.cameraStop),
    );
  });

  newPhotoInput.addEventListener("change", () => {
    const file = newPhotoInput.files[0];
    if (!file) {
      newPhotoPreview.src = "";
      newPhotoPreview.classList.add("hidden");
      return;
    }

    if (newPhotoPreview.dataset.objectUrl)
      URL.revokeObjectURL(newPhotoPreview.dataset.objectUrl);
    newPhotoPreview.dataset.objectUrl = URL.createObjectURL(file);
    newPhotoPreview.src = newPhotoPreview.dataset.objectUrl;
    newPhotoPreview.classList.remove("hidden");
  });

  section
    .querySelector("#doctorForm")
    .addEventListener("submit", async (event) => {
      event.preventDefault();

      const form = event.currentTarget;
      const formData = new FormData(form);

      if (!formData.get("middleName")) formData.delete("middleName");
      stopAllCameras();

      try {
        await createDoctor(formData);
        await renderAdminDoctors(section);
        alert("Врач успешно создан.");
      } catch (error) {
        showError(section.querySelector("#doctorMessage"), error);
      }
    });

  section.querySelectorAll("[data-photo-input]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.dataset.photoInput;
      const preview = section.querySelector(`[data-photo-preview="${id}"]`);
      const removeCheckbox = section.querySelector(
        `[data-remove-photo="${id}"]`,
      );
      const file = input.files[0];

      if (file) {
        if (preview.dataset.objectUrl)
          URL.revokeObjectURL(preview.dataset.objectUrl);
        preview.dataset.objectUrl = URL.createObjectURL(file);
        preview.src = preview.dataset.objectUrl;
        preview.classList.remove("hidden");
        removeCheckbox.checked = false;
        removeCheckbox.disabled = true;
      } else {
        removeCheckbox.disabled = false;
        if (preview.dataset.objectUrl) {
          URL.revokeObjectURL(preview.dataset.objectUrl);
          delete preview.dataset.objectUrl;
        }
        const originalPhoto = preview.dataset.originalPhoto;
        if (originalPhoto) {
          preview.src = originalPhoto;
          preview.classList.remove("hidden");
        } else {
          preview.classList.add("hidden");
        }
      }
    });
  });

  section.querySelectorAll("[data-remove-photo]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const id = checkbox.dataset.removePhoto;
      const input = section.querySelector(`[data-photo-input="${id}"]`);
      const preview = section.querySelector(`[data-photo-preview="${id}"]`);
      if (checkbox.checked) {
        input.value = "";
        preview.classList.add("hidden");
      } else {
        if (preview.dataset.objectUrl) {
          URL.revokeObjectURL(preview.dataset.objectUrl);
          delete preview.dataset.objectUrl;
        }
        const originalPhoto = preview.dataset.originalPhoto;
        if (originalPhoto) {
          preview.src = originalPhoto;
          preview.classList.remove("hidden");
        }
      }
    });
  });

  section.querySelectorAll("[data-doctor-form]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const id = form.dataset.doctorForm;
      const formData = new FormData(form);
      const message = section.querySelector(`[data-doctor-message="${id}"]`);

      if (!formData.get("removePhoto")) formData.delete("removePhoto");
      stopAllCameras();

      try {
        await updateDoctor(id, formData);
        await renderAdminDoctors(section);
        alert("Данные врача обновлены.");
      } catch (error) {
        showError(message, error);
      }
    });
  });
};

const renderSpecialties = async (section) => {
  const specialties = await getAdminSpecialties();
  specialties.sort(
    (a, b) =>
      Number(b.isActive) - Number(a.isActive) ||
      a.name.localeCompare(b.name, "ru-RU"),
  );

  section.innerHTML = `
    <h3>Специальности</h3>

    <form id="specialtyForm" class="data-form">
      <h3>Добавить специальность</h3>
      <label>Название
        <input name="name" minlength="2" maxlength="100" required>
      </label>
      <label>Описание
        <textarea name="description" rows="3" maxlength="500"></textarea>
      </label>
      <button class="submit-button" type="submit">Добавить</button>
      <div id="specialtyMessage"></div>
    </form>

    <div class="data-list">
      ${
        specialties.length
          ? specialties
              .map(
                (specialty) => `
        <article class="data-card">
          <div class="data-card-main">
            <h4>${escapeHTML(specialty.name)}</h4>
            <p>${escapeHTML(specialty.description || "Описание отсутствует")}</p>
            <p>Статус: ${specialty.isActive ? "Активна" : "Неактивна"}</p>
          </div>
          <div class="data-card-actions">
            <button type="button" class="secondary-button" data-edit-specialty="${escapeHTML(specialty.id)}">Изменить</button>
            ${
              specialty.isActive
                ? `<button type="button" class="danger-button" data-deactivate-specialty="${escapeHTML(specialty.id)}">Деактивировать</button>`
                : `<button type="button" class="submit-button" data-activate-specialty="${escapeHTML(specialty.id)}">Активировать</button>`
            }
            <button type="button" class="danger-button" data-delete-specialty="${escapeHTML(specialty.id)}">Удалить</button>
          </div>
          <form class="data-form hidden" data-specialty-edit-form="${escapeHTML(specialty.id)}">
            <h4>Изменение специальности</h4>
            <label>Название
              <input name="name" minlength="2" maxlength="100" value="${escapeHTML(specialty.name)}" required>
            </label>
            <label>Описание
              <textarea name="description" rows="3" maxlength="500">${escapeHTML(specialty.description || "")}</textarea>
            </label>
            <div class="data-card-actions">
              <button type="submit" class="submit-button">Сохранить</button>
              <button type="button" class="secondary-button" data-cancel-specialty-edit="${escapeHTML(specialty.id)}">Отмена</button>
            </div>
            <div data-specialty-edit-message></div>
          </form>
        </article>
      `,
              )
              .join("")
          : `<p class="empty-state">Специальностей пока нет.</p>`
      }
    </div>
  `;

  section
    .querySelector("#specialtyForm")
    .addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = {
        name: form.elements.name.value.trim(),
        description: form.elements.description.value.trim() || null,
      };
      try {
        await createSpecialty(data);
        await renderSpecialties(section);
      } catch (error) {
        showError(section.querySelector("#specialtyMessage"), error);
      }
    });

  section.querySelectorAll("[data-edit-specialty]").forEach((button) => {
    button.addEventListener("click", () => {
      const form = section.querySelector(
        `[data-specialty-edit-form="${button.dataset.editSpecialty}"]`,
      );
      form.classList.toggle("hidden");
    });
  });

  section.querySelectorAll("[data-cancel-specialty-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      section
        .querySelector(
          `[data-specialty-edit-form="${button.dataset.cancelSpecialtyEdit}"]`,
        )
        .classList.add("hidden");
    });
  });

  section.querySelectorAll("[data-specialty-edit-form]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await updateSpecialty(form.dataset.specialtyEditForm, {
          name: form.elements.name.value.trim(),
          description: form.elements.description.value.trim() || null,
        });
        await renderSpecialties(section);
      } catch (error) {
        showError(form.querySelector("[data-specialty-edit-message]"), error);
      }
    });
  });

  section.querySelectorAll("[data-deactivate-specialty]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (
        !confirm(
          "Деактивировать специальность? Она останется в базе и её можно будет активировать снова.",
        )
      )
        return;
      try {
        await updateSpecialty(button.dataset.deactivateSpecialty, {
          isActive: false,
        });
        await renderSpecialties(section);
      } catch (error) {
        alert(error.message);
      }
    });
  });

  section.querySelectorAll("[data-activate-specialty]").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await updateSpecialty(button.dataset.activateSpecialty, {
          isActive: true,
        });
        await renderSpecialties(section);
        alert("Специальность активирована.");
      } catch (error) {
        button.disabled = false;
        alert(error.message);
      }
    });
  });

  section.querySelectorAll("[data-delete-specialty]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (
        !confirm(
          "Удалить специальность без возможности восстановления? Если к ней привязаны врачи, сначала переназначьте их.",
        )
      )
        return;
      try {
        await deleteSpecialty(button.dataset.deleteSpecialty);
        await renderSpecialties(section);
      } catch (error) {
        alert(error.message);
      }
    });
  });
};

const renderSchedules = async (section) => {
  const doctors = await getDoctors();
  const employmentOrder = { ACTIVE: 0, ON_LEAVE: 1, INACTIVE: 2 };
  doctors.sort(
    (a, b) =>
      (employmentOrder[a.employmentStatus] ?? 3) -
        (employmentOrder[b.employmentStatus] ?? 3) ||
      getDoctorName(a).localeCompare(getDoctorName(b), "ru-RU"),
  );

  if (!doctors.length) {
    section.innerHTML = `
      <h3>Расписание</h3>
      <p class="empty-state">Сначала добавьте врача.</p>
    `;
    return;
  }

  section.innerHTML = `
    <h3>Расписание врачей</h3>

    <h3 class="subsection-title">Сводка рабочих смен по врачам</h3>
    <div id="scheduleOverview" class="data-list"><p>Загрузка расписания...</p></div>

    <label class="select-label">
      Выберите врача для редактирования
      <select id="scheduleDoctor">
        ${doctorOptions(doctors)}
      </select>
    </label>

    <div id="scheduleContent"></div>
  `;

  const select = section.querySelector("#scheduleDoctor");
  const content = section.querySelector("#scheduleContent");
  const overview = section.querySelector("#scheduleOverview");

  try {
    const overviewItems = await Promise.all(
      doctors.map(async (doctor) => ({
        doctor,
        schedules: await getDoctorSchedules(doctor.id),
      })),
    );
    overview.innerHTML = overviewItems
      .map(
        ({ doctor, schedules }) => `
      <article class="data-card">
        <div class="data-card-main">
          <h4>${escapeHTML(getDoctorName(doctor))}</h4>
          <p>${escapeHTML(doctor.specialty?.name || "Без специальности")}</p>
          <p>Статус: ${employmentLabels[doctor.employmentStatus] || doctor.employmentStatus}</p>
          ${
            schedules.length
              ? schedules
                  .map(
                    (item) =>
                      `<p>${weekdays[item.dayOfWeek]}: ${String(item.startTime).slice(11, 16)} — ${String(item.endTime).slice(11, 16)}</p>`,
                  )
                  .join("")
              : '<p class="muted-text">Рабочее время не задано.</p>'
          }
        </div>
      </article>
    `,
      )
      .join("");
  } catch (error) {
    showError(overview, error);
  }

  const loadSchedule = async () => {
    const doctorId = select.value;
    const selectedDoctor = doctors.find((doctor) => doctor.id === doctorId);

    content.innerHTML = `<p>Загрузка расписания...</p>`;

    try {
      const [schedules, exceptions] = await Promise.all([
        getDoctorSchedules(doctorId),
        getScheduleExceptions(doctorId),
      ]);

      content.innerHTML = `
        <h3>Расписание врача: ${escapeHTML(getDoctorName(selectedDoctor))}</h3>
        <p>Специальность: ${escapeHTML(selectedDoctor?.specialty?.name || "—")}</p>

        <form id="scheduleTemplateForm" class="data-form">
          <h3>Заполнить расписание по шаблону</h3>
          <p>Выберите дни и время. После создания каждый интервал можно изменить отдельно.</p>
          <div class="weekday-checkboxes">
            ${weekdays
              .slice(1)
              .map(
                (day, index) =>
                  `<label><input type="checkbox" name="templateDays" value="${index + 1}" ${index < 5 ? "checked" : ""}> ${day}</label>`,
              )
              .join("")}
            <label><input type="checkbox" name="templateDays" value="0"> Воскресенье</label>
          </div>
          <div class="form-grid">
            <label>Начало<input name="startTime" type="time" value="09:00" required></label>
            <label>Окончание<input name="endTime" type="time" value="17:00" required></label>
          </div>
          <label><input type="checkbox" name="replaceExisting"> Заменить существующие интервалы выбранных дней</label>
          <button class="submit-button" type="submit">Применить шаблон</button>
        </form>

        <form id="scheduleForm" class="data-form">
          <h3>Добавить отдельный интервал</h3>

          <label>День недели
            <select name="dayOfWeek" required>
              ${weekdays
                .map(
                  (day, index) => `
                <option value="${index}">${day}</option>
              `,
                )
                .join("")}
            </select>
          </label>

          <div class="form-grid">
            <label>Начало
              <input name="startTime" type="time" required>
            </label>

            <label>Окончание
              <input name="endTime" type="time" required>
            </label>
          </div>

          <button class="submit-button" type="submit">Добавить расписание</button>
        </form>

        <h3 class="subsection-title">Еженедельное расписание</h3>

        <div class="data-list">
          ${
            schedules.length
              ? schedules
                  .map(
                    (item) => `
            <article class="data-card">
              <form class="schedule-edit-form" data-edit-schedule="${escapeHTML(item.id)}">
                <div class="form-grid">
                  <label>День недели
                    <select name="dayOfWeek">
                      ${weekdays.map((day, index) => `<option value="${index}" ${item.dayOfWeek === index ? "selected" : ""}>${day}</option>`).join("")}
                    </select>
                  </label>
                  <label>Начало<input name="startTime" type="time" value="${String(item.startTime).slice(11, 16)}" required></label>
                  <label>Окончание<input name="endTime" type="time" value="${String(item.endTime).slice(11, 16)}" required></label>
                </div>
                <div class="data-card-actions">
                  <button type="submit" class="secondary-button">Сохранить интервал</button>
                  <button type="button" class="danger-button" data-delete-schedule="${escapeHTML(item.id)}">Удалить</button>
                </div>
              </form>
            </article>
          `,
                  )
                  .join("")
              : `<p class="empty-state">Рабочее время не задано.</p>`
          }
        </div>

        <form id="exceptionForm" class="data-form">
          <h3>Добавить исключение</h3>

          <label>Дата
            <input name="date" type="date" required>
          </label>

          <label>Тип
            <select name="type" id="exceptionType">
              <option value="DAY_OFF">Выходной</option>
              <option value="EXTRA_SHIFT">Дополнительная смена</option>
            </select>
          </label>

          <div class="form-grid" id="exceptionTimes">
            <label>Начало
              <input name="startTime" type="time">
            </label>

            <label>Окончание
              <input name="endTime" type="time">
            </label>
          </div>

          <label>Причина
            <input name="reason">
          </label>

          <button class="submit-button" type="submit">Добавить исключение</button>
        </form>

        <h3 class="subsection-title">Исключения</h3>

        <div class="data-list">
          ${
            exceptions.length
              ? exceptions
                  .map(
                    (item) => `
            <article class="data-card">
              <div class="data-card-main">
                <h4>${formatDateOnly(item.date)}</h4>
                <p>${item.type === "DAY_OFF" ? "Выходной" : "Дополнительная смена"}</p>
                <p>${escapeHTML(item.reason || "Без пояснения")}</p>
              </div>
              <button
                type="button"
                class="danger-button"
                data-delete-exception="${escapeHTML(item.id)}"
              >
                Удалить
              </button>
            </article>
          `,
                  )
                  .join("")
              : `<p class="empty-state">Исключений нет.</p>`
          }
        </div>
      `;

      const exceptionType = content.querySelector("#exceptionType");
      const exceptionTimes = content.querySelector("#exceptionTimes");

      const updateExceptionFields = () => {
        const isExtra = exceptionType.value === "EXTRA_SHIFT";
        exceptionTimes.classList.toggle("hidden", !isExtra);

        exceptionTimes.querySelectorAll("input").forEach((input) => {
          input.required = isExtra;
        });
      };

      exceptionType.addEventListener("change", updateExceptionFields);
      updateExceptionFields();

      content
        .querySelector("#scheduleTemplateForm")
        .addEventListener("submit", async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const formData = new FormData(form);
          const days = formData.getAll("templateDays").map(Number);
          const data = {
            days,
            startTime: formData.get("startTime"),
            endTime: formData.get("endTime"),
            replaceExisting: formData.get("replaceExisting") === "on",
          };
          try {
            await createDoctorScheduleTemplate(doctorId, data);
            await loadSchedule();
          } catch (error) {
            alert(error.message);
          }
        });

      content.querySelectorAll("[data-edit-schedule]").forEach((form) => {
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          const data = Object.fromEntries(new FormData(form).entries());
          data.dayOfWeek = Number(data.dayOfWeek);
          try {
            await updateDoctorSchedule(form.dataset.editSchedule, data);
            await loadSchedule();
          } catch (error) {
            alert(error.message);
          }
        });
      });

      content
        .querySelector("#scheduleForm")
        .addEventListener("submit", async (event) => {
          event.preventDefault();

          const data = Object.fromEntries(
            new FormData(event.currentTarget).entries(),
          );
          data.dayOfWeek = Number(data.dayOfWeek);

          try {
            await createDoctorSchedule(doctorId, data);
            await loadSchedule();
          } catch (error) {
            alert(error.message);
          }
        });

      content
        .querySelector("#exceptionForm")
        .addEventListener("submit", async (event) => {
          event.preventDefault();

          const data = Object.fromEntries(
            new FormData(event.currentTarget).entries(),
          );

          if (!data.reason) delete data.reason;

          if (data.type === "DAY_OFF") {
            delete data.startTime;
            delete data.endTime;
          }

          try {
            await createScheduleException(doctorId, data);
            await loadSchedule();
          } catch (error) {
            alert(error.message);
          }
        });

      content.querySelectorAll("[data-delete-schedule]").forEach((button) => {
        button.addEventListener("click", async () => {
          if (!confirm("Удалить рабочее время?")) return;

          try {
            await deleteDoctorSchedule(button.dataset.deleteSchedule);
            await loadSchedule();
          } catch (error) {
            alert(error.message);
          }
        });
      });

      content.querySelectorAll("[data-delete-exception]").forEach((button) => {
        button.addEventListener("click", async () => {
          if (!confirm("Удалить исключение?")) return;

          try {
            await deleteScheduleException(button.dataset.deleteException);
            await loadSchedule();
          } catch (error) {
            alert(error.message);
          }
        });
      });
    } catch (error) {
      showError(content, error);
    }
  };

  select.addEventListener("change", loadSchedule);
  await loadSchedule();
};

// КАБИНЕТ ВРАЧА

const renderDoctorPanel = async () => {
  actionsElement.innerHTML = `
    <h2>Кабинет врача</h2>
    <div id="doctorAppointments"></div>
  `;

  const container = document.getElementById("doctorAppointments");

  try {
    const [appointments, doctors, referrals] = await Promise.all([
      getDoctorAppointments(),
      getDoctors(),
      getMyReferrals(),
    ]);
    const referralDoctors = doctors.filter(
      (doctor) =>
        doctor.employmentStatus === "ACTIVE" &&
        doctor.specialty?.isActive !== false &&
        !/(терапевт|терапия)/i.test(String(doctor.specialty?.name || "")),
    );

    container.innerHTML = `
      <h3>Мои записи</h3>

      <div class="appointment-list">
        ${
          appointments.length
            ? appointments
                .map(
                  (item) => `
          <article class="data-card" data-filter-date="${clinicDateString(new Date(item.appointmentDate))}">
            <div class="data-card-main">
              <h4>${escapeHTML(getPatientName(item))}</h4>
              <p>Дата: ${formatDate(item.appointmentDate)}</p>
              <p>Телефон: ${escapeHTML(item.patientPhone)}</p>
              <p>Причина: ${escapeHTML(item.reason || "Не указана")}</p>
              <span class="status status-${item.status.toLowerCase()}">${statusLabels[item.status] || item.status}</span>
            </div>

            ${
              item.status === "BOOKED"
                ? new Date(item.appointmentDate).getTime() +
                    Number(item.duration) * 60000 <=
                  Date.now()
                  ? `<div class="data-card-actions">
                        <button type="button" class="submit-button" data-status="COMPLETED" data-id="${escapeHTML(item.id)}">Завершить приём</button>
                        <button type="button" class="secondary-button" data-status="NO_SHOW" data-id="${escapeHTML(item.id)}">Неявка</button>
                      </div>`
                  : `<p class="muted-text">Отметить завершение или неявку можно после окончания приёма.</p>`
                : ""
            }
            ${
              ["BOOKED", "COMPLETED"].includes(item.status)
                ? `
              <button type="button" class="secondary-button" data-toggle-referral="${escapeHTML(item.id)}">Направить к специалисту</button>
              <form class="data-form referral-form hidden" data-referral-form="${escapeHTML(item.id)}" data-patient-id="${escapeHTML(item.patientId)}">
                <h4>Запись пациента к другому специалисту</h4>
                <label>Специалист
                  <select name="targetDoctorId" required>
                    <option value="">Выберите специалиста</option>
                    ${doctorOptions(referralDoctors)}
                  </select>
                </label>
                <label>Начальная дата поиска
                  <input name="fromDate" type="date" min="${todayString()}" value="${todayString()}" required>
                </label>
                <button type="button" class="secondary-button" data-referral-find="${escapeHTML(item.id)}">Найти время на 60 дней</button>
                <div data-referral-slots="${escapeHTML(item.id)}"></div>
                <input type="hidden" name="appointmentDate">
                <label>Причина направления
                  <textarea name="reason" rows="2" maxlength="500" required></textarea>
                </label>
                <button type="submit" class="submit-button" disabled>Создать запись</button>
              </form>
            `
                : ""
            }
          </article>
        `,
                )
                .join("")
            : `<p class="empty-state">Записей пока нет.</p>`
        }
      </div>

      <section class="referral-history">
        <h3 class="subsection-title">Мои направления</h3>
        <div class="data-list">
          ${
            referrals.length
              ? referrals
                  .map(
                    (referral) => `
            <article class="data-card">
              <div class="data-card-main">
                <h4>${escapeHTML([referral.patient?.lastName, referral.patient?.firstName, referral.patient?.middleName].filter(Boolean).join(" "))}</h4>
                <p>Специалист: ${escapeHTML(getDoctorName(referral.targetDoctor))}</p>
                <p>Направление: ${escapeHTML(referral.reason)}</p>
                <p>Дата записи: ${referral.appointment ? formatDate(referral.appointment.appointmentDate) : "Запись удалена"}</p>
                <p>Создано: ${formatDate(referral.createdAt)}</p>
                <span class="status status-completed">${referral.status === "USED" ? "Запись создана" : escapeHTML(referral.status)}</span>
              </div>
            </article>
          `,
                  )
                  .join("")
              : '<p class="empty-state">Вы ещё не создавали направлений.</p>'
          }
        </div>
      </section>
    `;

    attachTextFilter(container, ".appointment-list", "Поиск по моим записям");

    container.querySelectorAll("[data-toggle-referral]").forEach((button) => {
      button.addEventListener("click", () => {
        const form = container.querySelector(
          `[data-referral-form="${button.dataset.toggleReferral}"]`,
        );
        form.classList.toggle("hidden");
      });
    });

    container.querySelectorAll("[data-referral-find]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset.referralFind;
        const form = container.querySelector(`[data-referral-form="${id}"]`);
        const doctorId = form.elements.targetDoctorId.value;
        const fromDate = form.elements.fromDate.value;
        const slotsContainer = form.querySelector(
          `[data-referral-slots="${id}"]`,
        );
        form.elements.appointmentDate.value = "";
        form.querySelector('button[type="submit"]').disabled = true;
        if (!doctorId || !fromDate) {
          slotsContainer.innerHTML = `<p class="error-message">Выберите специалиста и дату.</p>`;
          return;
        }
        slotsContainer.innerHTML = `<p>Поиск свободного времени...</p>`;
        try {
          const days = await getAvailableSlotsRange(doctorId, fromDate, 60);
          if (!days.length) {
            slotsContainer.innerHTML = `<p class="empty-state">Свободных слотов нет.</p>`;
            return;
          }
          slotsContainer.innerHTML = days
            .map(
              (day) => `
            <section class="available-day"><h4>${formatClinicDateHeading(day.date)}</h4>
              <div class="slots-grid">${day.slots
                .map(
                  (slot) => `
                <button type="button" class="slot-button" data-referral-slot="${escapeHTML(slot.start)}">${new Date(slot.start).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Almaty" })}</button>
              `,
                )
                .join("")}</div>
            </section>
          `,
            )
            .join("");
          slotsContainer
            .querySelectorAll("[data-referral-slot]")
            .forEach((slotButton) => {
              slotButton.addEventListener("click", () => {
                slotsContainer
                  .querySelectorAll(".slot-button")
                  .forEach((item) => item.classList.remove("selected"));
                slotButton.classList.add("selected");
                form.elements.appointmentDate.value =
                  slotButton.dataset.referralSlot;
                form.querySelector('button[type="submit"]').disabled = false;
              });
            });
        } catch (error) {
          showError(slotsContainer, error);
        }
      });
    });

    container.querySelectorAll("[data-referral-form]").forEach((form) => {
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          await createReferralBooking({
            patientId: form.dataset.patientId,
            targetDoctorId: form.elements.targetDoctorId.value,
            appointmentDate: form.elements.appointmentDate.value,
            reason: form.elements.reason.value.trim(),
          });
          alert("Пациент записан к выбранному специалисту.");
          await renderDoctorPanel();
        } catch (error) {
          alert(error.message);
        }
      });
    });

    container.querySelectorAll("[data-status]").forEach((button) => {
      button.addEventListener("click", async () => {
        const label =
          button.dataset.status === "COMPLETED"
            ? "завершить приём"
            : "отметить неявку";

        if (!confirm(`Вы действительно хотите ${label}?`)) return;

        try {
          await updateAppointmentStatus(
            button.dataset.id,
            button.dataset.status,
          );

          await renderDoctorPanel();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  } catch (error) {
    showError(container, error);
  }
};

// КАБИНЕТ ПАЦИЕНТА

const renderPatientPanel = async () => {
  actionsElement.innerHTML = `
    <h2>Кабинет пациента</h2>

    <div class="data-form">
      <h3>Записаться на приём</h3>

      <form id="bookingForm">
        <label>Врач
          <select name="doctorId" id="bookingDoctor" required>
            <option value="">Загрузка врачей...</option>
          </select>
        </label>
        <div id="bookingDoctorPreview"></div>

        <label>Дата приёма
          <input
            name="date"
            id="bookingDate"
            type="date"
            min="${todayString()}"
            required
          >
        </label>

        <div class="slot-search-actions">
          <button type="button" class="secondary-button" id="findSlots">
            Найти свободное время на выбранную дату
          </button>
          <button type="button" class="secondary-button" id="findRangeSlots">
            Найти свободное время на ближайшие 60 дней
          </button>
        </div>

        <div id="availableSlots"></div>

        <label>Причина обращения
          <select name="reasonPreset" id="reasonPreset">
            <option value="">Не указывать</option>
            <option value="Первичный приём">Первичный приём</option>
            <option value="Повторный приём">Повторный приём</option>
            <option value="Консультация">Консультация</option>
            <option value="Профилактический осмотр">Профилактический осмотр</option>
            <option value="Другое">Другая причина</option>
          </select>
        </label>
        <label id="customReasonField" class="hidden">Объясните почему
          <textarea name="customReason" id="customReason" rows="3" maxlength="500" placeholder="Опишите причину обращения (необязательно)"></textarea>
        </label>

        <button type="submit" class="submit-button" id="bookButton" disabled>
          Подтвердить запись
        </button>

        <div id="bookingMessage"></div>
      </form>
    </div>

    <div id="patientAppointments"></div>
  `;

  const doctorSelect = document.getElementById("bookingDoctor");
  const dateInput = document.getElementById("bookingDate");
  const slotsContainer = document.getElementById("availableSlots");
  const bookingForm = document.getElementById("bookingForm");
  const bookButton = document.getElementById("bookButton");
  const bookingMessage = document.getElementById("bookingMessage");
  const doctorPreview = document.getElementById("bookingDoctorPreview");
  const reasonPreset = document.getElementById("reasonPreset");
  const customReason = document.getElementById("customReason");
  const customReasonField = document.getElementById("customReasonField");
  const updateCustomReasonVisibility = () => {
    customReasonField.classList.toggle(
      "hidden",
      reasonPreset.value !== "Другое",
    );
  };
  reasonPreset.addEventListener("change", updateCustomReasonVisibility);
  updateCustomReasonVisibility();
  let activeDoctors = [];

  selectedSlot = null;
  currentSlots = [];

  try {
    const doctors = await getDoctors();

    activeDoctors = doctors.filter(
      (doctor) =>
        doctor.employmentStatus === "ACTIVE" &&
        doctor.specialty?.isActive !== false,
    );

    doctorSelect.innerHTML = `
      <option value="">Выберите врача</option>
      ${doctorOptions(activeDoctors)}
    `;

    const updateDoctorPreview = () => {
      const doctor = activeDoctors.find(
        (item) => item.id === doctorSelect.value,
      );

      if (!doctor) {
        doctorPreview.innerHTML = "";
        return;
      }

      doctorPreview.innerHTML = `
        <div class="booking-doctor-preview">
          ${doctor.photoUrl ? `<img src="${escapeHTML(doctor.photoUrl)}" alt="Фотография врача">` : ""}
          <div>
            <strong>${escapeHTML(getDoctorName(doctor))}</strong>
            <p>${escapeHTML(doctor.specialty?.name || "Без специальности")}</p>
          </div>
        </div>
      `;
    };

    doctorSelect.addEventListener("change", updateDoctorPreview);
    updateDoctorPreview();
  } catch (error) {
    doctorSelect.innerHTML = `<option value="">Не удалось загрузить врачей</option>`;
    showError(bookingMessage, error);
  }

  document.getElementById("findSlots").addEventListener("click", async () => {
    const doctorId = doctorSelect.value;
    const date = dateInput.value;

    selectedSlot = null;
    bookButton.disabled = true;

    if (!doctorId || !date) {
      slotsContainer.innerHTML = `<p class="error-message">Выберите врача и дату.</p>`;
      return;
    }

    slotsContainer.innerHTML = `<p>Поиск свободного времени...</p>`;

    try {
      currentSlots = await getAvailableSlots(doctorId, date);

      if (!currentSlots.length) {
        slotsContainer.innerHTML = `
          <p class="empty-state">На выбранную дату свободного времени нет.</p>
        `;
        return;
      }

      slotsContainer.innerHTML = `
        <p class="slots-title">Свободное время:</p>
        <div class="slots-grid">
          ${currentSlots
            .map(
              (slot, index) => `
            <button
              type="button"
              class="slot-button"
              data-slot="${index}"
            >
              ${new Date(slot.start).toLocaleTimeString("ru-RU", {
                hour: "2-digit",
                minute: "2-digit",
                timeZone: CLINIC_TIME_ZONE,
              })}
            </button>
          `,
            )
            .join("")}
        </div>
      `;

      slotsContainer.querySelectorAll("[data-slot]").forEach((button) => {
        button.addEventListener("click", () => {
          slotsContainer.querySelectorAll(".slot-button").forEach((item) => {
            item.classList.remove("selected");
          });

          button.classList.add("selected");
          selectedSlot = currentSlots[Number(button.dataset.slot)];
          bookButton.disabled = false;
        });
      });
    } catch (error) {
      showError(slotsContainer, error);
    }
  });

  document
    .getElementById("findRangeSlots")
    .addEventListener("click", async () => {
      const doctorId = doctorSelect.value;
      const from = dateInput.value || todayString();
      selectedSlot = null;
      bookButton.disabled = true;
      if (!doctorId) {
        slotsContainer.innerHTML = `<p class="error-message">Сначала выберите врача.</p>`;
        return;
      }
      slotsContainer.innerHTML = `<p>Поиск свободных дат...</p>`;
      try {
        const days = await getAvailableSlotsRange(doctorId, from, 60);
        if (!days.length) {
          slotsContainer.innerHTML = `<p class="empty-state">В ближайшие 60 дней свободных слотов нет.</p>`;
          return;
        }
        slotsContainer.innerHTML = days
          .map(
            (day) => `
        <section class="available-day">
          <h4>${formatClinicDateHeading(day.date)}</h4>
          <div class="slots-grid">
            ${day.slots
              .map(
                (slot) => `
              <button type="button" class="slot-button" data-range-slot="${escapeHTML(slot.start)}">
                ${new Date(slot.start).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Almaty" })}
              </button>
            `,
              )
              .join("")}
          </div>
        </section>
      `,
          )
          .join("");
        slotsContainer
          .querySelectorAll("[data-range-slot]")
          .forEach((button) => {
            button.addEventListener("click", () => {
              slotsContainer
                .querySelectorAll(".slot-button")
                .forEach((item) => item.classList.remove("selected"));
              button.classList.add("selected");
              selectedSlot = { start: button.dataset.rangeSlot };
              dateInput.value = clinicDateString(
                new Date(button.dataset.rangeSlot),
              );
              bookButton.disabled = false;
            });
          });
      } catch (error) {
        showError(slotsContainer, error);
      }
    });

  doctorSelect.addEventListener("change", () => {
    selectedSlot = null;
    bookButton.disabled = true;
    slotsContainer.innerHTML = "";
  });
  dateInput.addEventListener("change", () => {
    selectedSlot = null;
    bookButton.disabled = true;
    slotsContainer.innerHTML = "";
  });

  bookingForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedSlot) {
      showError(bookingMessage, new Error("Сначала выберите время приёма."));
      return;
    }

    const reason =
      reasonPreset.value === "Другое"
        ? customReason.value.trim() || "Другая причина"
        : reasonPreset.value;

    try {
      await createAppointment({
        doctorId: doctorSelect.value,
        appointmentDate: new Date(selectedSlot.start).toISOString(),
        ...(reason ? { reason } : {}),
      });

      alert("Вы успешно записаны на приём.");
      await renderPatientPanel();
    } catch (error) {
      showError(bookingMessage, error);
    }
  });

  await renderPatientAppointments();
};

const renderPatientAppointments = async () => {
  const container = document.getElementById("patientAppointments");

  try {
    const appointments = await getMyAppointments();

    container.innerHTML = `
      <h3 class="subsection-title">Мои записи</h3>

      <div class="appointment-list">
        ${
          appointments.length
            ? appointments
                .map(
                  (item) => `
          <article class="data-card" data-filter-date="${clinicDateString(new Date(item.appointmentDate))}">
            <div class="data-card-main">
              <h4>${escapeHTML(getDoctorName(item.doctor))}</h4>
              <p>Специальность: ${escapeHTML(item.doctor?.specialty?.name || "—")}</p>
              <p>Дата: ${formatDate(item.appointmentDate)}</p>
              <p>Причина: ${escapeHTML(item.reason || "Не указана")}</p>
              <span class="status status-${item.status.toLowerCase()}">
                ${statusLabels[item.status] || item.status}
              </span>
            </div>

            ${
              item.status === "BOOKED" &&
              new Date(item.appointmentDate) > new Date()
                ? `
              <div class="data-card-actions">
                <button type="button" class="secondary-button" data-reschedule-toggle="${escapeHTML(item.id)}">Перенести</button>
                <button type="button" class="danger-button" data-cancel="${escapeHTML(item.id)}">Отменить запись</button>
              </div>
              <div class="reschedule-panel hidden" data-reschedule-panel="${escapeHTML(item.id)}">
                <label>Найти новое время с даты
                  <input type="date" min="${todayString()}" value="${todayString()}" data-reschedule-date="${escapeHTML(item.id)}">
                </label>
                <button type="button" class="secondary-button" data-reschedule-find="${escapeHTML(item.id)}">Найти время на 60 дней</button>
                <div data-reschedule-slots="${escapeHTML(item.id)}"></div>
                <button type="button" class="submit-button" data-reschedule-save="${escapeHTML(item.id)}" disabled>Подтвердить перенос</button>
              </div>
            `
                : ""
            }
          </article>
        `,
                )
                .join("")
            : `<p class="empty-state">У вас пока нет записей.</p>`
        }
      </div>
    `;

    attachTextFilter(container, ".appointment-list", "Поиск по моим записям");

    container.querySelectorAll("[data-reschedule-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        container
          .querySelector(
            `[data-reschedule-panel="${button.dataset.rescheduleToggle}"]`,
          )
          .classList.toggle("hidden");
      });
    });

    container.querySelectorAll("[data-reschedule-find]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset.rescheduleFind;
        const appointment = appointments.find((item) => item.id === id);
        const panel = container.querySelector(
          `[data-reschedule-panel="${id}"]`,
        );
        const start = panel.querySelector(
          `[data-reschedule-date="${id}"]`,
        ).value;
        const slotsElement = panel.querySelector(
          `[data-reschedule-slots="${id}"]`,
        );
        const saveButton = panel.querySelector(
          `[data-reschedule-save="${id}"]`,
        );
        panel.dataset.selectedDateTime = "";
        saveButton.disabled = true;
        slotsElement.innerHTML = `<p>Поиск свободного времени...</p>`;
        try {
          const days = await getAvailableSlotsRange(
            appointment.doctor.id,
            start,
            60,
          );
          if (!days.length) {
            slotsElement.innerHTML = `<p class="empty-state">Свободных слотов нет.</p>`;
            return;
          }
          slotsElement.innerHTML = days
            .map(
              (day) => `
            <section class="available-day"><h4>${formatClinicDateHeading(day.date)}</h4>
              <div class="slots-grid">${day.slots
                .map(
                  (slot) => `
                <button type="button" class="slot-button" data-reschedule-slot="${escapeHTML(slot.start)}">${new Date(slot.start).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Almaty" })}</button>
              `,
                )
                .join("")}</div>
            </section>
          `,
            )
            .join("");
          slotsElement
            .querySelectorAll("[data-reschedule-slot]")
            .forEach((slotButton) => {
              slotButton.addEventListener("click", () => {
                slotsElement
                  .querySelectorAll(".slot-button")
                  .forEach((item) => item.classList.remove("selected"));
                slotButton.classList.add("selected");
                panel.dataset.selectedDateTime =
                  slotButton.dataset.rescheduleSlot;
                saveButton.disabled = false;
              });
            });
        } catch (error) {
          showError(slotsElement, error);
        }
      });
    });

    container.querySelectorAll("[data-reschedule-save]").forEach((button) => {
      button.addEventListener("click", async () => {
        const id = button.dataset.rescheduleSave;
        const panel = container.querySelector(
          `[data-reschedule-panel="${id}"]`,
        );
        if (!panel.dataset.selectedDateTime) return;
        try {
          await rescheduleAppointment(id, panel.dataset.selectedDateTime);
          alert("Запись успешно перенесена.");
          await renderPatientAppointments();
        } catch (error) {
          alert(error.message);
        }
      });
    });

    container.querySelectorAll("[data-cancel]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Отменить запись на приём?")) return;

        try {
          await cancelAppointment(button.dataset.cancel);
          await renderPatientAppointments();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  } catch (error) {
    showError(container, error);
  }
};

// ЗАПУСК

const logout = () => {
  localStorage.removeItem("clinic-token");
  localStorage.removeItem("clinic-user");
  window.location.href = "/";
};

document.getElementById("logoutButton").addEventListener("click", logout);

const token = localStorage.getItem("clinic-token");

if (!token) {
  window.location.href = "/";
} else {
  try {
    const user = await getProfile();

    localStorage.setItem("clinic-user", JSON.stringify(user));

    welcome.textContent = `Здравствуйте, ${user.firstName}!`;
    roleElement.textContent = roles[user.role] || user.role;

    renderProfile(user);

    if (user.role === "ADMIN") {
      renderAdminPanel();
    } else if (user.role === "DOCTOR") {
      await renderDoctorPanel();
    } else {
      await renderPatientPanel();
    }
  } catch (error) {
    logout();
  }
}
