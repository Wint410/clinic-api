export const errorHandler = (err, req, res, next) => {
  console.error(err);

  let status = err.status || err.statusCode;
  let message = err.message;

  if (err.code === "P2002") {
    status = 409;
    message = "Запись с такими уникальными данными уже существует";
  } else if (err.code === "P2025") {
    status = 404;
    message = "Запрашиваемая запись не найдена";
  } else if (err.code === "P2003") {
    status = 409;
    message = "Операция нарушает связи между данными";
  } else if (String(err.code || "").startsWith("LIMIT_")) {
    status = 400;
    message = "Файл превышает допустимые ограничения";
  }

  if (!status || status < 400 || status > 599) status = 500;
  if (status === 500) message = "Внутренняя ошибка сервера";

  res.status(status).json({ message: message || "Произошла ошибка" });
};
