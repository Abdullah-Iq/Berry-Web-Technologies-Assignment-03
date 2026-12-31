import { fileTypeFromBuffer } from "file-type";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";
import { badRequest, forbidden, notFound } from "../utils/httpError.js";
import { storage } from "../services/storageService.js";

const IMAGES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const DOCUMENTS = ["application/pdf"];

const isParticipant = async (conversationId, uid) =>
  Boolean((await db.doc(`conversations/${conversationId}`).get()).get("participants")?.includes(uid));

export async function upload(req, res) {
  if (!req.file) throw badRequest("Choose a file to upload.");
  const { purpose, conversationId } = req.valid;
  const isChat = purpose === "chat";
  // Inspect the file's bytes. The name and Content-Type come from the browser and can lie.
  const detected = await fileTypeFromBuffer(req.file.buffer);
  const allowed = isChat ? [...IMAGES, ...DOCUMENTS] : IMAGES;
  if (!detected || !allowed.includes(detected.mime)) {
    throw badRequest(isChat ? "Only JPG, PNG, WebP, GIF and PDF files are allowed." : "Only JPG, PNG, WebP and GIF images are allowed.");
  }
  if (isChat && (!conversationId || !(await isParticipant(conversationId, req.user.uid)))) throw forbidden();

  const isImage = IMAGES.includes(detected.mime);
  const saved = await storage().save(req.file.buffer, { folder: purpose, isImage, isPrivate: isChat, ext: detected.ext });
  const ref = db.collection("files").doc();
  const file = {
    ownerId: req.user.uid, purpose, conversationId: conversationId || null,
    visibility: isChat ? "private" : "public",
    name: req.file.originalname.slice(0, 120), mime: detected.mime, size: req.file.size, isImage, ...saved,
  };
  await ref.set({ ...file, createdAt: FieldValue.serverTimestamp() });
  res.status(201).json({ id: ref.id, name: file.name, mime: file.mime, size: file.size, isImage, url: file.url });
}

/** Private files get a link that expires after 10 minutes, after an ownership check. */
export async function accessUrl(req, res) {
  const file = (await db.doc(`files/${req.params.id}`).get()).data();
  if (!file) throw notFound("File");
  if (file.visibility === "public") return res.json({ url: file.url });
  const allowed =
    file.ownerId === req.user.uid || req.user.role === "admin" || (await isParticipant(file.conversationId, req.user.uid));
  if (!allowed) throw forbidden();
  res.json({ url: storage().signedUrl(file) });
}
