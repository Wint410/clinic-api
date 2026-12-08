
import * as specialtyService from "../services/specialty.service.js";

export const getAll = async (req, res, next) => {
  try {
    const specialties = await specialtyService.getAll();
    res.status(200).json(specialties);
  } catch (error) {
    next(error);
  }
};

export const getAllForAdmin = async (req, res, next) => {
  try {
    const specialties = await specialtyService.getAllForAdmin();
    res.status(200).json(specialties);
  } catch (error) {
    next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    const specialty = await specialtyService.getById(req.params.id, req.user.id, req.user.role);
    res.status(200).json(specialty);
  } catch (error) {
    next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const specialty = await specialtyService.create(req.body);
    res.status(201).json(specialty);
  } catch (error) {
    next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const specialty = await specialtyService.update(req.params.id, req.body);
    res.status(200).json(specialty);
  } catch (error) {
    next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await specialtyService.remove(req.params.id);
    res.status(200).json({ message: "Специальность удалена" });
  } catch (error) {
    next(error);
  }
};
