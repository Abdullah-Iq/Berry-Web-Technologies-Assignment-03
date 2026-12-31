import { Router } from "express";
import multer from "multer";
import * as c from "../controllers/uploadController.js";
import { authenticate, requireVerified } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { uploadSchema } from "../validators.js";

// 4 MB because Vercel rejects request bodies over 4.5 MB.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } });

export const uploadRoutes = Router();
uploadRoutes.use(authenticate, requireVerified);
uploadRoutes.post("/", upload.single("file"), validate(uploadSchema), c.upload);
uploadRoutes.get("/:id/url", c.accessUrl);
