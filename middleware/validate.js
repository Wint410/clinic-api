const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const validate = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error.issues.map(({ path, message, code }) => ({
        path,
        message,
        code,
      }));
      return res.status(400).json({
        message: "Ошибка валидации",
        errors,
      });
    }

    req.body = result.data;
    next();
  };
};

export const validateUuidParams = (...paramNames) => (req, res, next) => {
  for (const paramName of paramNames) {
    if (!UUID_PATTERN.test(req.params[paramName] || "")) {
      return res.status(400).json({
        message: `Параметр ${paramName} должен содержать корректный UUID`,
      });
    }
  }
  next();
};
