import multer from "multer";

const storage = multer.memoryStorage();

const fileFilter = (req, file, callback) => {
  if (!["image/png", "image/jpeg"].includes(file.mimetype)) {
    const error = new Error("Разрешены только фотографии PNG и JPG");
    error.status = 400;
    return callback(error);
  }

  callback(null, true);
};

export const uploadDoctorPhoto = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
});
