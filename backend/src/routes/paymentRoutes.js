import { Router } from "express";
import * as c from "../controllers/paymentController.js";
import { authenticate, requireVerified } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { checkoutSchema, verifyPaymentSchema } from "../validators.js";

export const paymentRoutes = Router();
paymentRoutes.use(authenticate, requireVerified);
paymentRoutes.post("/checkout", validate(checkoutSchema), c.checkout);
paymentRoutes.post("/verify", validate(verifyPaymentSchema), c.verify);
