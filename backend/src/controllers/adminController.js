import { FieldValue } from "firebase-admin/firestore";
import { auth, db } from "../config/firebase.js";
import { badRequest, conflict, notFound } from "../utils/httpError.js";
import { docToJson } from "../utils/serialize.js";
import { audit } from "../services/auditService.js";
import { notify } from "../services/notificationService.js";
import { clearSearchCache } from "../services/searchService.js";

const count = async (query) => (await query.count().get()).data().count;

export async function stats(_req, res) {
  const c = (name) => db.collection(name);
  const [users, tutors, listings, bookings, completed, openReports, newMessages, payments] = await Promise.all([
    count(c("users")), count(c("users").where("role", "==", "tutor")), count(c("listings").where("visible", "==", true)),
    count(c("bookings")), count(c("bookings").where("status", "==", "completed")),
    count(c("reports").where("status", "==", "open")), count(c("contactMessages").where("status", "==", "new")),
    c("payments").where("status", "==", "paid").select("amount").get(),
  ]);
  const revenue = payments.docs.reduce((sum, p) => sum + p.get("amount"), 0);
  res.json({ users, tutors, listings, bookings, completed, openReports, newMessages, revenue });
}

const LISTS = ["users", "listings", "bookings", "reports", "contactMessages", "auditLogs", "payments"];

/** Newest first, one page at a time: orderBy() + startAfter() + limit(). */
export async function list(req, res) {
  const { collection } = req.params;
  if (!LISTS.includes(collection)) throw notFound("Collection");
  const { limit, after } = req.valid;
  let query = db.collection(collection).orderBy("createdAt", "desc").limit(limit + 1);
  if (after) {
    const cursor = await db.doc(`${collection}/${after}`).get();
    if (cursor.exists) query = query.startAfter(cursor);
  }
  const { docs } = await query.get();
  const page = docs.slice(0, limit);
  res.json({ results: page.map(docToJson), next: docs.length > limit ? page.at(-1).id : null });
}

export async function updateUser(req, res) {
  const { id } = req.params;
  const { role, status } = req.valid;
  if (id === req.user.uid) throw badRequest("You cannot change your own role or status.");
  const ref = db.doc(`users/${id}`);
  const before = (await ref.get()).data();
  if (!before) throw notFound("User");
  const changes = { ...(role && { role }), ...(status && { status }) };
  await ref.update({ ...changes, updatedAt: FieldValue.serverTimestamp() });
  if (role) await db.doc(`profiles/${id}`).update({ role });

  if (status) {
    await auth.updateUser(id, { disabled: status === "suspended" });
    if (status === "suspended") await auth.revokeRefreshTokens(id);
  }
  // A tutor who is suspended or no longer a tutor must disappear from search.
  const canTeach = (role ?? before.role) === "tutor" && (status ?? before.status) === "active";
  const listings = await db.collection("listings").where("tutorId", "==", id).get();
  await Promise.all(listings.docs.map((l) =>
    l.ref.update({ visible: canTeach && l.get("status") === "active" && !l.get("hidden") })));
  clearSearchCache();
  await audit(req.user, "user.update", id, JSON.stringify(changes));
  res.json(docToJson(await ref.get()));
}

export async function moderateListing(req, res) {
  const { hidden, reason } = req.valid;
  const ref = db.doc(`listings/${req.params.id}`);
  const snap = await ref.get();
  if (!snap.exists) throw notFound("Listing");
  const owner = (await db.doc(`users/${snap.get("tutorId")}`).get()).data();
  const visible = !hidden && snap.get("status") === "active" && owner?.role === "tutor" && owner?.status === "active";
  await ref.update({ hidden, visible });
  clearSearchCache();
  await audit(req.user, hidden ? "listing.hide" : "listing.restore", ref.id, reason);
  await notify(snap.get("tutorId"), {
    type: "moderation", title: hidden ? "Listing hidden by an admin" : "Listing restored",
    body: `${snap.get("title")}.${reason ? ` ${reason}` : ""}`, link: "/app/listings",
  });
  res.json(docToJson(await ref.get()));
}

export async function setReportStatus(req, res) {
  const ref = db.doc(`reports/${req.params.id}`);
  if (!(await ref.get()).exists) throw notFound("Report");
  await ref.update({ status: req.valid.status, handledBy: req.user.uid });
  await audit(req.user, `report.${req.valid.status}`, ref.id);
  res.json(docToJson(await ref.get()));
}

export async function markMessageRead(req, res) {
  const ref = db.doc(`contactMessages/${req.params.id}`);
  if (!(await ref.get()).exists) throw notFound("Message");
  await ref.update({ status: "read" });
  res.json(docToJson(await ref.get()));
}

export async function createCategory(req, res) {
  const id = req.valid.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!id) throw badRequest("Use letters or numbers in the category name.");
  const ref = db.doc(`categories/${id}`);
  if ((await ref.get()).exists) throw conflict("That category already exists.");
  await ref.set({ ...req.valid, createdAt: FieldValue.serverTimestamp() });
  await audit(req.user, "category.create", id);
  res.status(201).json(docToJson(await ref.get()));
}

export async function updateCategory(req, res) {
  const ref = db.doc(`categories/${req.params.id}`);
  if (!(await ref.get()).exists) throw notFound("Category");
  await ref.update(req.valid);
  const listings = await db.collection("listings").where("categoryId", "==", ref.id).get();
  await Promise.all(listings.docs.map((l) => l.ref.update({ categoryName: req.valid.name })));
  clearSearchCache();
  await audit(req.user, "category.update", ref.id);
  res.json(docToJson(await ref.get()));
}

export async function deleteCategory(req, res) {
  const used = await db.collection("listings").where("categoryId", "==", req.params.id).limit(1).get();
  if (!used.empty) throw conflict("Listings still use this category. Move them first.");
  await db.doc(`categories/${req.params.id}`).delete();
  await audit(req.user, "category.delete", req.params.id);
  res.status(204).end();
}
