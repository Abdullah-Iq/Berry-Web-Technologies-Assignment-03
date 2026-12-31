import { Router } from "express";
import * as c from "../controllers/adminController.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { adminUserSchema, categorySchema, moderateSchema, pageSchema, reportStatusSchema } from "../validators.js";

export const adminRoutes = Router();
adminRoutes.use(authenticate, requireRole("admin"));
adminRoutes.get("/stats", c.stats);
adminRoutes.get("/list/:collection", validate(pageSchema, "query"), c.list);
adminRoutes.patch("/users/:id", validate(adminUserSchema), c.updateUser);
adminRoutes.patch("/listings/:id", validate(moderateSchema), c.moderateListing);
adminRoutes.patch("/reports/:id", validate(reportStatusSchema), c.setReportStatus);
adminRoutes.patch("/contact-messages/:id", c.markMessageRead);
adminRoutes.post("/categories", validate(categorySchema), c.createCategory);
adminRoutes.put("/categories/:id", validate(categorySchema), c.updateCategory);
adminRoutes.delete("/categories/:id", c.deleteCategory);
