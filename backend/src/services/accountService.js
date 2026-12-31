import { auth, db } from "../config/firebase.js";
import { changeBooking } from "./bookingService.js";
import { clearSearchCache } from "./searchService.js";
import { storage } from "./storageService.js";

async function deleteWhere(collection, field, uid) {
  for (;;) {
    const snap = await db.collection(collection).where(field, "==", uid).limit(300).get();
    if (snap.empty) return;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/**
 * Removes the person's private data and their login. Bookings, payments and sent messages
 * stay because they are also the other person's records, but the name is removed.
 */
export async function deleteAccount(user) {
  const { uid } = user;
  const bookings = await db.collection("bookings").where("participants", "array-contains", uid).get();
  for (const b of bookings.docs) {
    if (["pending", "confirmed"].includes(b.get("status"))) {
      await changeBooking(b.id, { action: "cancel", reason: "Account deleted" }, user);
    }
    const mine = b.get("tutorId") === uid ? "tutorName" : "studentName";
    await b.ref.update({ [mine]: "Deleted user", ...(mine === "studentName" ? { phone: "", note: "" } : {}) });
  }
  const conversations = await db.collection("conversations").where("participants", "array-contains", uid).get();
  await Promise.all(conversations.docs.map((c) => c.ref.update({ [`info.${uid}`]: { name: "Deleted user", photoURL: "" } })));

  const listings = await db.collection("listings").where("tutorId", "==", uid).get();
  await Promise.all(listings.docs.map((l) => db.doc(`listingEmbeddings/${l.id}`).delete()));

  const files = await db.collection("files").where("ownerId", "==", uid).where("purpose", "in", ["avatar", "listing", "article"]).get();
  await Promise.all(files.docs.map(async (f) => { await storage().remove(f.data()); await f.ref.delete(); }));

  await Promise.all([
    deleteWhere("listings", "tutorId", uid),
    deleteWhere("articles", "authorId", uid),
    deleteWhere("tasks", "userId", uid),
    deleteWhere("notifications", "userId", uid),
    db.doc(`profiles/${uid}`).delete(),
    db.doc(`users/${uid}`).delete(),
  ]);
  clearSearchCache();
  await auth.deleteUser(uid);
}
