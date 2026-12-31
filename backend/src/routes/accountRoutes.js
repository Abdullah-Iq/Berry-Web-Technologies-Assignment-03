import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as c from "../controllers/accountController.js";
import { authenticate, requireVerified } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { contactSchema, geocodeSchema } from "../validators.js";

const contactLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false,
  message: { error: { message: "Too many messages. Please try again later." } },
});

export const accountRoutes = Router();
accountRoutes.delete("/me", authenticate, c.removeMe);
accountRoutes.post("/me/sync", authenticate, c.syncProfile);
accountRoutes.post("/conversations/:id/notify", authenticate, requireVerified, c.notifyMessage);
accountRoutes.post("/contact", contactLimit, validate(contactSchema), c.contact);
accountRoutes.get("/geo/geocode", authenticate, validate(geocodeSchema, "query"), c.geocode);
