import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";

const build = ({ type, title, body, link }, userId) => ({
  userId, type, title, body, link, read: false, createdAt: FieldValue.serverTimestamp(),
});

/** Only the server can create notifications; browsers receive them through onSnapshot(). */
export const notify = (userId, content) => db.collection("notifications").add(build(content, userId));

/** A fixed id keeps one notification per chat instead of one per message. */
export const notifyOnce = (id, userId, content) => db.doc(`notifications/${id}`).set(build(content, userId));
