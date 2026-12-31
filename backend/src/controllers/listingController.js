import { db } from "../config/firebase.js";
import { notFound } from "../utils/httpError.js";
import { docToJson } from "../utils/serialize.js";
import * as listings from "../services/listingService.js";
import { freeSlots } from "../services/bookingService.js";
import { searchListings } from "../services/searchService.js";

export const search = async (req, res) => res.json(await searchListings(req.valid));

export async function getOne(req, res) {
  const snap = await db.doc(`listings/${req.params.id}`).get();
  if (!snap.exists || !snap.get("visible")) throw notFound("Listing");
  res.json(docToJson(snap));
}
export const slots = async (req, res) => res.json({ slots: await freeSlots(req.params.id, req.valid, req.user) });
export async function mine(req, res) {
  const snap = await db.collection("listings").where("tutorId", "==", req.user.uid).orderBy("createdAt", "desc").get();
  res.json({ results: snap.docs.map(docToJson) });
}
export const create = async (req, res) => res.status(201).json(await listings.createListing(req.valid, req.user));
export const update = async (req, res) => res.json(await listings.updateListing(req.params.id, req.valid, req.user));
export const setStatus = async (req, res) => res.json(await listings.setListingStatus(req.params.id, req.valid.status, req.user));
export async function remove(req, res) {
  await listings.deleteListing(req.params.id, req.user);
  res.status(204).end();
}
