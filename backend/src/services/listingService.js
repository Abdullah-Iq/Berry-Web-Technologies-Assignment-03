import sanitizeHtml from "sanitize-html";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";
import { badRequest, forbidden, notFound } from "../utils/httpError.js";
import { docToJson } from "../utils/serialize.js";
import { embed, isConfigured } from "./embeddingService.js";
import { clearSearchCache } from "./searchService.js";

const toText = (html) =>
  sanitizeHtml(html.replace(/<\/(p|li|h\d)>/g, " "), { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
const clean = (html) =>
  sanitizeHtml(html, { allowedTags: sanitizeHtml.defaults.allowedTags.concat(["h1", "h2", "u", "s"]) });

export const embeddingText = (l) =>
  `Subject area: ${l.categoryName}\nLesson: ${l.title}\nTopics: ${l.subjects.join(", ")}\nLevel: ${l.level}\nDescription: ${l.descriptionText}`;

/** Embeddings live in their own server-only collection so browsers never download them. */
export async function indexListing(id, listing) {
  if (!isConfigured()) return false;
  try {
    const vector = await embed(embeddingText(listing), "RETRIEVAL_DOCUMENT");
    await db.doc(`listingEmbeddings/${id}`).set({ embedding: FieldValue.vector(vector), updatedAt: FieldValue.serverTimestamp() });
    return true;
  } catch (error) {
    console.error(`Embedding failed for listing ${id} (run "npm run reindex" later):`, error.message);
    return false;
  }
}

async function prepare(input, user) {
  const category = await db.doc(`categories/${input.categoryId}`).get();
  if (!category.exists) throw badRequest("That category does not exist.");
  let imageURL = "";
  if (input.imageFileId) {
    const file = (await db.doc(`files/${input.imageFileId}`).get()).data();
    if (!file || file.ownerId !== user.uid || file.purpose !== "listing") throw badRequest("That image is not one of your uploads.");
    imageURL = file.url;
  }
  const descriptionHtml = clean(input.descriptionHtml);
  return { ...input, descriptionHtml, descriptionText: toText(descriptionHtml), categoryName: category.get("name"), imageURL };
}

export async function getOwned(id, user) {
  const snap = await db.doc(`listings/${id}`).get();
  if (!snap.exists) throw notFound("Listing");
  if (snap.get("tutorId") !== user.uid) throw forbidden("This listing belongs to another tutor.");
  return snap;
}

export async function createListing(input, user) {
  const data = await prepare(input, user);
  const ref = await db.collection("listings").add({
    ...data,
    tutorId: user.uid, tutorName: user.name, tutorPhotoURL: user.photoURL,
    status: "active", hidden: false, visible: true, ratingAvg: 0, ratingCount: 0,
    createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
  });
  await indexListing(ref.id, data);
  clearSearchCache();
  return docToJson(await ref.get());
}

export async function updateListing(id, input, user) {
  const snap = await getOwned(id, user);
  const data = await prepare(input, user);
  await snap.ref.update({ ...data, updatedAt: FieldValue.serverTimestamp() });
  await indexListing(id, data);
  clearSearchCache();
  return docToJson(await snap.ref.get());
}

/** visible = the tutor has it active AND no admin hid it AND the tutor is not suspended. */
export async function setListingStatus(id, status, user) {
  const snap = await getOwned(id, user);
  await snap.ref.update({ status, visible: status === "active" && !snap.get("hidden") });
  clearSearchCache();
  return docToJson(await snap.ref.get());
}

export async function deleteListing(id, user) {
  const snap = await getOwned(id, user);
  const open = await db.collection("bookings").where("listingId", "==", id).where("status", "in", ["pending", "confirmed"]).limit(1).get();
  if (!open.empty) throw badRequest("This listing has open bookings. Finish or cancel them first, or pause the listing.");
  await Promise.all([snap.ref.delete(), db.doc(`listingEmbeddings/${id}`).delete()]);
  clearSearchCache();
}
