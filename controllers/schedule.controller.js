
import * as scheduleService from "../services/schedule.service.js";

export const getByDoctor = async (req, res, next) => {
  try {
    const schedules = await scheduleService.getByDoctor(req.params.doctorId);
    res.status(200).json(schedules);
  } catch (error) {
    next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const schedule = await scheduleService.create({
      ...req.body,
      doctorId: req.params.doctorId,
    });

    res.status(201).json(schedule);
  } catch (error) {
    next(error);
  }
};

export const createTemplate = async (req, res, next) => {
  try {
    const schedules = await scheduleService.createTemplate(req.params.doctorId, req.body);
    res.status(201).json(schedules);
  } catch (error) {
    next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const schedule = await scheduleService.update(req.params.id, req.body);
    res.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await scheduleService.remove(req.params.id);
    res.status(200).json({ message: "Расписание удалено" });
  } catch (error) {
    next(error);
  }
};
