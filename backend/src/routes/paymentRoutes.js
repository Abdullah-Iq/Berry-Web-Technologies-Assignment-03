import { Router } from "express";
import * as c from "../controllers/paymentController.js";
import { authenticate, requireVerified } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { paymentSchema } from "../validators.js";

export const paymentRoutes = Router();
paymentRoutes.use(authenticate, requireVerified);
paymentRoutes.post("/checkout", validate(paymentSchema), c.checkout);
paymentRoutes.post("/sync", validate(paymentSchema), c.sync);
