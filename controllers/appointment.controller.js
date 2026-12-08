import * as appointmentService from "../services/appointment.service.js";

export const getAvailableSlots = async (req, res, next) => {
  try {
    const { doctorId, date } = req.query;
    const slots = await appointmentService.getAvailableSlots(doctorId, date);
    res.status(200).json(slots);
  } catch (error) {
    next(error);
  }
};

export const getAvailableSlotsRange = async (req, res, next) => {
  try {
    const { doctorId, from, days = "60" } = req.query;
    const slots = await appointmentService.getAvailableSlotsRange(doctorId, from, Number(days));
    res.status(200).json(slots);
  } catch (error) {
    next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const appointment = await appointmentService.create(req.user.id, req.body);
    res.status(201).json(appointment);
  } catch (error) {
    next(error);
  }
};

export const getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await appointmentService.getMyAppointments(
      req.user.id,
    );
    res.status(200).json(appointments);
  } catch (error) {
    next(error);
  }
};

export const getDoctorAppointments = async (req, res, next) => {
  try {
    const appointments = await appointmentService.getDoctorAppointments(
      req.user.id,
    );
    res.status(200).json(appointments);
  } catch (error) {
    next(error);
  }
};

export const cancel = async (req, res, next) => {
  try {
    const appointment = await appointmentService.cancel(
      req.user.id,
      req.params.id,
    );
    res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
};

export const reschedule = async (req, res, next) => {
  try {
    const appointment = await appointmentService.reschedule(
      req.user.id,
      req.params.id,
      req.body.appointmentDate,
    );
    res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    res.status(200).json(await appointmentService.getById(req.params.id));
  } catch (error) {
    next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    res.status(200).json(await appointmentService.updateAppointment(req.params.id, req.body));
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const appointment = await appointmentService.updateStatus(
      req.params.id,
      req.body.status,
      req.user.id,
      req.user.role,
    );
    res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
};

export const moveToTrash = async (req, res, next) => {
  try {
    const appointment = await appointmentService.moveToTrash(req.params.id);
    res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
};

export const getTrash = async (req, res, next) => {
  try {
    const appointments = await appointmentService.getTrash();
    res.status(200).json(appointments);
  } catch (error) {
    next(error);
  }
};

export const restore = async (req, res, next) => {
  try {
    const appointment = await appointmentService.restore(req.params.id);
    res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
};

export const permanentlyDelete = async (req, res, next) => {
  try {
    await appointmentService.permanentlyDelete(req.params.id);
    res.status(200).json({ message: "Запись удалена окончательно" });
  } catch (error) {
    next(error);
  }
};

export default {};
