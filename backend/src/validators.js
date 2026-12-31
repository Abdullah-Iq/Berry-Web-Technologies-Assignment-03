import { z } from "zod";

const time = z.string().regex(/^([01]\d|2[0-3]):(00|30)$/, "Use a time on the hour or half hour, such as 09:30");
const phone = z.string().regex(/^\+[1-9]\d{6,14}$/, "Enter a valid international phone number");
const id = z.string().min(1).max(200).regex(/^[^/]+$/);
const bool = z.enum(["true", "false"]).transform((v) => v === "true");

export const availabilitySchema = z
  .array(z.object({ day: z.number().int().min(0).max(6), from: time, to: time }))
  .min(1, "Add at least one available time")
  .max(21)
  .refine((all) => all.every((w) => w.from < w.to), "Each end time must be after its start time");

const listingFields = {
  title: z.string().trim().min(5).max(100),
  descriptionHtml: z.string().min(20).max(20000),
  categoryId: id,
  subjects: z.array(z.string().trim().min(1).max(40)).min(1, "Choose at least one subject").max(10),
  languages: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  level: z.enum(["school", "college", "university", "professional"]),
  mode: z.enum(["online", "in-person", "both"]),
  pricePerHour: z.number().min(0).max(100000),
  city: z.string().trim().max(80).default(""),
  address: z.string().trim().max(200).default(""),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable().default(null),
  availability: availabilitySchema,
  imageFileId: id.nullable().default(null),
};
export const listingSchema = z
  .object(listingFields)
  .refine((l) => l.mode === "online" || l.city, { path: ["city"], message: "City is needed for in-person lessons" });

export const listingStatusSchema = z.object({ status: z.enum(["active", "paused"]) });

export const searchSchema = z.object({
  q: z.string().trim().max(200).default(""),
  strategy: z.enum(["hybrid", "keyword", "fuzzy", "semantic"]).default("hybrid"),
  category: id.optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  day: z.coerce.number().int().min(0).max(6).optional(),
  mode: z.enum(["online", "in-person"]).optional(),
  level: z.enum(["school", "college", "university", "professional"]).optional(),
  sort: z.enum(["relevance", "price_asc", "price_desc", "newest", "rating"]).default("relevance"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(9),
});

export const slotsSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  duration: z.coerce.number().refine((d) => [30, 60, 90].includes(d), "Choose 30, 60 or 90 minutes"),
});

export const bookingSchema = z.object({
  listingId: id,
  start: z.iso.datetime(),
  duration: z.number().refine((d) => [30, 60, 90].includes(d), "Choose 30, 60 or 90 minutes"),
  mode: z.enum(["online", "in-person"]),
  phone,
  note: z.string().trim().max(500).default(""),
});
export const bookingActionSchema = z.object({
  action: z.enum(["confirm", "decline", "cancel", "complete"]),
  reason: z.string().trim().max(300).default(""),
});
export const reviewSchema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(5).max(1000) });
export const checkoutSchema = z.object({ bookingId: id });
export const verifyPaymentSchema = z.object({ sessionId: z.string().startsWith("cs_").max(200) });

export const uploadSchema = z.object({
  purpose: z.enum(["avatar", "listing", "article", "chat"]),
  conversationId: id.optional(),
});
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email(),
  phone: phone.or(z.literal("")).default(""),
  subject: z.string().trim().min(3).max(120),
  message: z.string().trim().min(10).max(3000),
});
export const geocodeSchema = z.object({ address: z.string().trim().min(3).max(200) });

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(200).default(""),
  icon: z.string().trim().max(8).default("📘"),
});
export const adminUserSchema = z
  .object({ role: z.enum(["student", "tutor", "admin"]).optional(), status: z.enum(["active", "suspended"]).optional() })
  .refine((v) => v.role || v.status, "Nothing to change");
export const moderateSchema = z.object({ hidden: z.boolean(), reason: z.string().trim().max(300).default("") });
export const reportStatusSchema = z.object({ status: z.enum(["open", "resolved", "dismissed"]) });
export const pageSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  after: id.optional(),
  hidden: bool.optional(),
});
