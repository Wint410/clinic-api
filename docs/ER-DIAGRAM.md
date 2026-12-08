# ER-диаграмма Clinic API

Диаграмма построена по всем моделям и полям текущей `prisma/schema.prisma`.

```mermaid
erDiagram
    User ||--o| Doctor : "учётная запись врача"
    User ||--o{ Appointment : "пациент"
    User ||--o{ Referral : "пациент"
    User ||--o{ Notification : "получает"
    Doctor ||--o{ Appointment : "принимает"
    Doctor ||--o{ DoctorSchedule : "имеет"
    Doctor ||--o{ DoctorScheduleException : "имеет"
    Doctor ||--o{ Referral : "направляет"
    Doctor ||--o{ Referral : "целевой специалист"
    Appointment ||--o| Referral : "оформлено по направлению"
    Appointment ||--o{ Notification : "создаёт"
    Specialty ||--o{ Doctor : "включает"

    User {
      uuid id PK
      string firstName
      string lastName
      string middleName
      date birthDate
      string phone
      string email UK
      string passwordHash
      UserRole role
      datetime createdAt
      datetime updatedAt
    }
    Doctor {
      uuid id PK
      uuid userId FK, UK
      uuid specialtyId FK
      string photoUrl
      DoctorEmploymentStatus employmentStatus
      int appointmentDuration
      datetime createdAt
      datetime updatedAt
    }
    Specialty {
      uuid id PK
      string name UK
      string description
      boolean isActive
      datetime createdAt
      datetime updatedAt
    }
    DoctorSchedule {
      uuid id PK
      uuid doctorId FK
      int dayOfWeek
      time startTime
      time endTime
    }
    DoctorScheduleException {
      uuid id PK
      uuid doctorId FK
      date date
      ScheduleExceptionType type
      string reason
      time startTime
      time endTime
    }
    Appointment {
      uuid id PK
      uuid patientId FK
      uuid doctorId FK
      datetime appointmentDate
      int duration
      string reason
      string comment
      string patientFirstName
      string patientLastName
      string patientMiddleName
      string patientPhone
      AppointmentStatus status
      string conclusion
      datetime trashedAt
      datetime createdAt
      datetime updatedAt
    }
    Referral {
      uuid id PK
      uuid appointmentId FK, UK
      uuid patientId FK
      uuid referringDoctorId FK
      uuid targetDoctorId FK
      string reason
      ReferralStatus status
      datetime createdAt
      datetime expiresAt
    }
    Notification {
      uuid id PK
      uuid userId FK
      uuid appointmentId FK
      string dedupeKey UK
      NotificationType type
      string title
      string message
      datetime readAt
      datetime createdAt
    }
```

**Обозначения:** `PK` — первичный ключ; `FK` — внешний ключ; `UK` — уникальное поле. `Referral.appointmentId` и `Notification.dedupeKey` необязательны, но уникальны, если заполнены. Поле `Referral.appointmentId` допускает `NULL`, чтобы сохранять историческое направление, даже если связанная запись удалена; `Notification.appointmentId` допускает `NULL`: уведомление сохраняется, даже если связанная запись позднее окончательно удалена. `dedupeKey` используется для предотвращения повторного создания одного и того же напоминания; обычные уведомления о переносах могут создаваться повторно.
