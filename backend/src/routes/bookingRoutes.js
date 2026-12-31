import { Router } from "express";
import * as c from "../controllers/bookingController.js";
import { authenticate, requireRole, requireVerified } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { bookingActionSchema, bookingSchema, reviewSchema } from "../validators.js";

export const bookingRoutes = Router();
bookingRoutes.use(authenticate, requireVerified);
bookingRoutes.post("/", requireRole("student"), validate(bookingSchema), c.create);
bookingRoutes.patch("/:id", validate(bookingActionSchema), c.change);
bookingRoutes.post("/:id/review", validate(reviewSchema), c.review);
