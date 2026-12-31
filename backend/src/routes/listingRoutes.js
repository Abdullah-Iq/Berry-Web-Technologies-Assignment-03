import { Router } from "express";
import * as c from "../controllers/listingController.js";
import { authenticate, requireRole, requireVerified } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { listingSchema, listingStatusSchema, searchSchema, slotsSchema } from "../validators.js";

export const listingRoutes = Router();
const tutor = [authenticate, requireVerified, requireRole("tutor")];

listingRoutes.get("/search", validate(searchSchema, "query"), c.search);
listingRoutes.get("/mine", tutor, c.mine);
listingRoutes.get("/:id", c.getOne);
listingRoutes.get("/:id/slots", authenticate, validate(slotsSchema, "query"), c.slots);
listingRoutes.post("/", tutor, validate(listingSchema), c.create);
listingRoutes.put("/:id", tutor, validate(listingSchema), c.update);
listingRoutes.patch("/:id/status", tutor, validate(listingStatusSchema), c.setStatus);
listingRoutes.delete("/:id", tutor, c.remove);
