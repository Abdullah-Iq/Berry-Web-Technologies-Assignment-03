import multer from "multer";
import { env } from "../config/env.js";

export const notFoundHandler = (req, res) =>
  res.status(404).json({ error: { message: `No route for ${req.method} ${req.path}` } });

// Express recognises an error handler by its four parameters.
export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "Files must be 4 MB or smaller." : err.message;
    return res.status(400).json({ error: { message } });
  }
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  const hidden = status === 500 && env.isProduction;
  res.status(status).json({
    error: { message: hidden ? "Something went wrong on the server." : err.message, details: err.details },
  });
}
