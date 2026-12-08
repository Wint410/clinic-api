
import * as exceptionService from "../services/scheduleException.service.js";

export const getByDoctor = async (req, res, next) => {
  try {
    const exceptions = await exceptionService.getByDoctor(req.params.doctorId);
    res.status(200).json(exceptions);
  } catch (error) {
    next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const exception = await exceptionService.create({
      ...req.body,
      doctorId: req.params.doctorId,
    });

    res.status(201).json(exception);
  } catch (error) {
    next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await exceptionService.remove(req.params.id);
    res.status(200).json({ message: "Исключение расписания удалено" });
  } catch (error) {
    next(error);
  }
};
