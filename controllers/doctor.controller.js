import * as doctorService from "../services/doctor.service.js";
import { saveDoctorPhoto, deleteDoctorPhoto } from "../services/doctorPhoto.service.js";

export const getAll = async (req, res, next) => {
  try {
    const doctors = await doctorService.getAll();
    res.status(200).json(doctors);
  } catch (error) {
    next(error);
  }
};

export const getAllForAdmin = async (req, res, next) => {
  try {
    const doctors = await doctorService.getAllForAdmin();
    res.status(200).json(doctors);
  } catch (error) {
    next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    const doctor = await doctorService.getById(req.params.id);
    res.status(200).json(doctor);
  } catch (error) {
    next(error);
  }
};

export const create = async (req, res, next) => {
  let photoUrl = null;
  let doctorCreated = false;

  try {
    photoUrl = await saveDoctorPhoto(req.file);
    const doctor = await doctorService.create({
      ...req.body,
      photoUrl,
    });
    doctorCreated = true;
    res.status(201).json(doctor);
  } catch (error) {
    if (photoUrl && !doctorCreated) {
      await deleteDoctorPhoto(photoUrl).catch((cleanupError) => {
        console.error("Не удалось удалить загруженную фотографию:", cleanupError);
      });
    }
    next(error);
  }
};

export const update = async (req, res, next) => {
  let newPhotoUrl = null;
  let doctorUpdated = false;

  try {
    const currentDoctor = await doctorService.getAdminById(req.params.id);

    if (req.file) {
      newPhotoUrl = await saveDoctorPhoto(req.file);
    }

    const data = { ...req.body };
    delete data.removePhoto;

    if (newPhotoUrl) {
      data.photoUrl = newPhotoUrl;
    } else if (req.body.removePhoto === "true") {
      data.photoUrl = null;
    }

    const doctor = await doctorService.update(req.params.id, data);
    doctorUpdated = true;

    if (newPhotoUrl || req.body.removePhoto === "true") {
      await deleteDoctorPhoto(currentDoctor.photoUrl).catch((cleanupError) => {
        console.error("Не удалось удалить старую фотографию:", cleanupError);
      });
    }

    res.status(200).json(doctor);
  } catch (error) {
    if (newPhotoUrl && !doctorUpdated) {
      await deleteDoctorPhoto(newPhotoUrl).catch((cleanupError) => {
        console.error("Не удалось удалить новую фотографию:", cleanupError);
      });
    }
    next(error);
  }
};
