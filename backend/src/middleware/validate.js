import { badRequest } from "../utils/httpError.js";

/** Parses req[source] with a Zod schema. The clean result is put on req.valid. */
export const validate = (schema, source = "body") => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    throw badRequest(details[0].field ? `${details[0].field}: ${details[0].message}` : details[0].message, details);
  }
  req.valid = result.data;
  next();
};
