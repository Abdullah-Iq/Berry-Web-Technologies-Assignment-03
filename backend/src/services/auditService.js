import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";

export const audit = (actor, action, target, details = "") =>
  db.collection("auditLogs").add({
    actorId: actor.uid, actorName: actor.name, action, target, details, createdAt: FieldValue.serverTimestamp(),
  });
