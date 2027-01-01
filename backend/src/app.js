import cors from "cors";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import { webhook } from "./controllers/paymentController.js";
import { errorHandler, notFoundHandler } from "./middleware/errors.js";
import { accountRoutes } from "./routes/accountRoutes.js";
import { adminRoutes } from "./routes/adminRoutes.js";
import { bookingRoutes } from "./routes/bookingRoutes.js";
import { listingRoutes } from "./routes/listingRoutes.js";
import { paymentRoutes } from "./routes/paymentRoutes.js";
import { uploadRoutes } from "./routes/uploadRoutes.js";
import { serveLocalFile } from "./services/storageService.js";

const app = express();
// Vercel puts one proxy in front, so the visitor's IP is one hop back.
if (env.isProduction) app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: env.corsOrigins }));

// The webhook needs the untouched body to check Paddle's signature, so it comes before express.json().
app.post("/api/payments/webhook", express.raw({ type: "application/json" }), webhook);

app.use(express.json({ limit: "200kb" }));
app.use("/api", rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }));

app.get(["/", "/api/health"], (_req, res) => res.json({ name: "Berry API", status: "ok" }));
app.use("/api/listings", listingRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", accountRoutes);
if (!env.isProduction) app.get("/local-files/:name", serveLocalFile);

app.use(notFoundHandler);
app.use(errorHandler);
export default app;
