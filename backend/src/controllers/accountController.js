import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";
import { env } from "../config/env.js";
import { HttpError, badRequest, forbidden, notFound, unavailable } from "../utils/httpError.js";
import { deleteAccount } from "../services/accountService.js";
import { notifyOnce } from "../services/notificationService.js";
import { clearSearchCache } from "../services/searchService.js";

export async function removeMe(req, res) {
  if (Date.now() / 1000 - req.user.authTime > 300) throw new HttpError(401, "Please sign in again before deleting your account.");
  if (req.user.role === "admin") throw badRequest("Ask another admin to change your role before deleting this account.");
  await deleteAccount(req.user);
  res.status(204).end();
}

/** Copies a new name or photo to the places that show it without an extra read. */
export async function syncProfile(req, res) {
  const { uid } = req.user;
  const profile = (await db.doc(`profiles/${uid}`).get()).data();
  if (!profile) throw notFound("Profile");
  const [listings, conversations] = await Promise.all([
    db.collection("listings").where("tutorId", "==", uid).get(),
    db.collection("conversations").where("participants", "array-contains", uid).get(),
  ]);
  const writes = [
    ...listings.docs.map((d) => [d.ref, { tutorName: profile.displayName, tutorPhotoURL: profile.photoURL }]),
    ...conversations.docs.map((d) => [d.ref, { [`info.${uid}`]: { name: profile.displayName, photoURL: profile.photoURL } }]),
  ];
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    writes.slice(i, i + 400).forEach(([ref, data]) => batch.update(ref, data));
    await batch.commit();
  }
  clearSearchCache();
  res.json({ updated: writes.length });
}

/** The browser cannot write to someone else's notifications, so it asks the server to. */
export async function notifyMessage(req, res) {
  const { id } = req.params;
  const conversation = (await db.doc(`conversations/${id}`).get()).data();
  if (!conversation) throw notFound("Conversation");
  if (!conversation.participants.includes(req.user.uid)) throw forbidden();
  if (conversation.lastMessage?.senderId !== req.user.uid) throw badRequest("There is no new message to announce.");
  const other = conversation.participants.find((p) => p !== req.user.uid);
  await notifyOnce(`chat_${id}_${other}`, other, {
    type: "message", title: `New message from ${req.user.name}`, body: conversation.lastMessage.text.slice(0, 120), link: `/app/messages/${id}`,
  });
  res.status(202).json({ message: "Notified." });
}

export async function contact(req, res) {
  await db.collection("contactMessages").add({ ...req.valid, status: "new", createdAt: FieldValue.serverTimestamp() });
  res.status(201).json({ message: "Thanks! Your message has been sent." });
}

/** Google Geocoding API. The key stays on the server. */
export async function geocode(req, res) {
  if (!env.googleMapsServerKey) throw unavailable("Address lookup is not set up. Click the map to choose a place.");
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.search = new URLSearchParams({ address: req.valid.address, key: env.googleMapsServerKey, region: "pk" });
  const data = await (await fetch(url)).json();
  if (data.status === "ZERO_RESULTS") throw notFound("Address");
  if (data.status !== "OK") {
    console.error("Geocoding failed:", data.status, data.error_message);
    throw new HttpError(502, "Google could not look up that address.");
  }
  const [first] = data.results;
  res.json({ address: first.formatted_address, location: first.geometry.location });
}
