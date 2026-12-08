import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDirectory = path.join(__dirname, "..", "public", "uploads", "doctors");

export const saveDoctorPhoto = async (file) => {
  if (!file) return null;

  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const isPng =
    file.buffer.length >= pngSignature.length &&
    file.buffer.subarray(0, pngSignature.length).equals(pngSignature);
  const isJpeg =
    file.buffer.length >= 3 &&
    file.buffer[0] === 0xff &&
    file.buffer[1] === 0xd8 &&
    file.buffer[2] === 0xff;

  if (!isPng && !isJpeg) {
    const error = new Error("Файл не является корректным изображением PNG или JPG");
    error.status = 400;
    throw error;
  }

  const extension = isPng ? ".png" : ".jpg";
  const filename = `${randomUUID()}${extension}`;

  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: "wx" });

  return `/uploads/doctors/${filename}`;
};

export const deleteDoctorPhoto = async (photoUrl) => {
  if (!photoUrl || !photoUrl.startsWith("/uploads/doctors/")) return;

  const filename = path.basename(photoUrl);
  if (filename !== photoUrl.slice("/uploads/doctors/".length)) return;

  try {
    await unlink(path.join(uploadDirectory, filename));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};
