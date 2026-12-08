import * as adminService from "../services/admin.service.js";

export const getPatients = async (req, res, next) => {
  try {
    const patients = await adminService.getPatients();
    res.status(200).json(patients);
  } catch (error) {
    next(error);
  }
};

export const createPatient = async (req, res, next) => {
  try {
    const patient = await adminService.createPatient(req.body);
    res.status(201).json(patient);
  } catch (error) {
    next(error);
  }
};

export const getAppointments = async (req, res, next) => {
  try {
    const appointments = await adminService.getAppointments();
    res.status(200).json(appointments);
  } catch (error) {
    next(error);
  }
};
