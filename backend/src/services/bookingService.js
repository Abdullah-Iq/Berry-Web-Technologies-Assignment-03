import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";
import { badRequest, conflict, forbidden, notFound } from "../utils/httpError.js";
import { docToJson } from "../utils/serialize.js";
import { candidateStarts, formatPk, lessonPrice, pkDate, unitsFor } from "../utils/slots.js";
import { notify } from "./notificationService.js";
import { refundPayment, toUsdCents } from "./paymentService.js";
import { clearSearchCache } from "./searchService.js";

const MAX_DAYS_AHEAD = 60;
const lockRef = (uid, unit) => db.doc(`bookingLocks/${uid}_${unit}`);
const locksFor = (b) =>
  unitsFor(b.start.toMillis(), b.duration).flatMap((unit) => [lockRef(b.tutorId, unit), lockRef(b.studentId, unit)]);

async function visibleListing(id) {
  const snap = await db.doc(`listings/${id}`).get();
  if (!snap.exists || !snap.get("visible")) throw notFound("Listing");
  return { id, ...snap.data() };
}

export async function freeSlots(listingId, { date, duration }, user) {
  const listing = await visibleListing(listingId);
  const starts = candidateStarts(listing.availability, date, duration).filter((s) => s > Date.now());
  const people = [listing.tutorId, user.uid];
  const units = [...new Set(starts.flatMap((s) => unitsFor(s, duration)))];
  if (!units.length) return [];
  const locks = await db.getAll(...units.flatMap((u) => people.map((p) => lockRef(p, u))));
  const taken = new Set(locks.filter((l) => l.exists).map((l) => l.get("unit")));
  return starts.filter((s) => unitsFor(s, duration).every((u) => !taken.has(u))).map((s) => new Date(s).toISOString());
}

/** Copied into the booking, so later edits to the listing do not move a booked lesson. */
const meetingPlace = ({ address, city }) => (!address ? city : address.includes(city) ? address : `${address}, ${city}`);

/**
 * Conflict prevention: a booking claims one lock document per 30-minute unit for both
 * people, in the same transaction. If any lock exists the whole booking fails, so two
 * students pressing "Book" together can never both succeed.
 */
export async function createBooking(input, user) {
  const listing = await visibleListing(input.listingId);
  if (listing.tutorId === user.uid) throw badRequest("You cannot book your own lesson.");
  if (listing.mode !== "both" && listing.mode !== input.mode) throw badRequest(`This tutor only teaches ${listing.mode}.`);
  const startMs = Date.parse(input.start);
  if (startMs <= Date.now()) throw badRequest("Choose a time in the future.");
  if (startMs > Date.now() + MAX_DAYS_AHEAD * 86400000) throw badRequest(`Lessons can be booked up to ${MAX_DAYS_AHEAD} days ahead.`);
  if (!candidateStarts(listing.availability, pkDate(startMs), input.duration).includes(startMs)) {
    throw badRequest("The tutor is not available at that time.");
  }

  const ref = db.collection("bookings").doc();
  const price = lessonPrice(listing.pricePerHour, input.duration);
  const booking = {
    listingId: listing.id, listingTitle: listing.title,
    tutorId: listing.tutorId, tutorName: listing.tutorName,
    studentId: user.uid, studentName: user.name,
    participants: [listing.tutorId, user.uid],
    start: Timestamp.fromMillis(startMs), end: Timestamp.fromMillis(startMs + input.duration * 60000),
    duration: input.duration, mode: input.mode, place: input.mode === "in-person" ? meetingPlace(listing) : "", phone: input.phone, note: input.note,
    price, chargeCents: toUsdCents(price), status: "pending", paymentStatus: price === 0 ? "free" : "unpaid", reviewed: false,
    createdAt: FieldValue.serverTimestamp(),
  };
  const locks = locksFor(booking);
  await db.runTransaction(async (tx) => {
    const existing = await tx.getAll(...locks);
    if (existing.some((l) => l.exists)) throw conflict("That time has just been taken. Please choose another.");
    unitsFor(startMs, input.duration).forEach((unit) => {
      for (const uid of booking.participants) tx.create(lockRef(uid, unit), { unit, userId: uid, bookingId: ref.id });
    });
    tx.create(ref, booking);
  });
  await notify(listing.tutorId, {
    type: "booking", title: "New booking request",
    body: `${user.name} asked for ${listing.title} on ${formatPk(new Date(startMs))}.`, link: `/app/bookings/${ref.id}`,
  });
  return docToJson(await ref.get());
}

const RULES = {
  confirm: { from: ["pending"], to: "confirmed", by: ["tutor"], title: "Booking confirmed" },
  decline: { from: ["pending"], to: "declined", by: ["tutor"], title: "Booking declined" },
  cancel: { from: ["pending", "confirmed"], to: "cancelled", by: ["tutor", "student"], title: "Booking cancelled" },
  complete: { from: ["confirmed"], to: "completed", by: ["tutor"], title: "Lesson completed" },
};

export async function changeBooking(id, { action, reason }, user) {
  const ref = db.doc(`bookings/${id}`);
  const rule = RULES[action];
  const before = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const b = snap.data();
    if (!b) throw notFound("Booking");
    const side = b.tutorId === user.uid ? "tutor" : b.studentId === user.uid ? "student" : null;
    if (!side || !rule.by.includes(side)) throw forbidden();
    if (!rule.from.includes(b.status)) throw conflict(`A ${b.status} booking cannot be changed this way.`);
    if (action === "confirm" && b.start.toMillis() < Date.now()) throw conflict("This lesson time has already passed.");
    if (action === "complete") {
      if (b.start.toMillis() > Date.now()) throw badRequest("You can complete a lesson once it has started.");
      if (b.paymentStatus === "unpaid") throw badRequest("The student has not paid for this lesson yet.");
    }
    tx.update(ref, { status: rule.to, statusReason: reason, updatedAt: FieldValue.serverTimestamp() });
    if (rule.to === "declined" || rule.to === "cancelled") locksFor(b).forEach((l) => tx.delete(l));
    if (action === "confirm") {
      tx.set(db.doc(`whiteboards/${id}`), { participants: b.participants, title: b.listingTitle, createdAt: FieldValue.serverTimestamp() });
    }
    return b;
  });
  if (action === "cancel" && before.paymentStatus === "paid") {
    // The lesson is already cancelled, so a Paddle problem must not undo that. Opening the booking retries the refund.
    await refundPayment(before.paymentId).catch((error) => console.error("Refund will be retried:", error.message));
  }
  await notify(before.participants.find((p) => p !== user.uid), {
    type: "booking", title: rule.title,
    body: `${before.listingTitle}, ${formatPk(before.start.toDate())}.${reason ? ` Reason: ${reason}` : ""}`,
    link: `/app/bookings/${id}`,
  });
  return docToJson(await ref.get());
}

/** One review per completed booking (the review id is the booking id). */
export async function reviewBooking(id, { rating, comment }, user) {
  const bookingRef = db.doc(`bookings/${id}`);
  const booking = await db.runTransaction(async (tx) => {
    const b = (await tx.get(bookingRef)).data();
    if (!b) throw notFound("Booking");
    if (b.studentId !== user.uid) throw forbidden();
    if (b.status !== "completed") throw badRequest("You can review a lesson after it is completed.");
    if (b.reviewed) throw conflict("You have already reviewed this lesson.");
    const listingRef = db.doc(`listings/${b.listingId}`);
    const listing = await tx.get(listingRef);
    tx.create(db.doc(`reviews/${id}`), {
      bookingId: id, listingId: b.listingId, tutorId: b.tutorId, studentId: user.uid, studentName: user.name,
      rating, comment, createdAt: FieldValue.serverTimestamp(),
    });
    tx.update(bookingRef, { reviewed: true });
    if (listing.exists) {
      const count = listing.get("ratingCount") + 1;
      const avg = (listing.get("ratingAvg") * (count - 1) + rating) / count;
      tx.update(listingRef, { ratingCount: count, ratingAvg: Number(avg.toFixed(2)) });
    }
    return b;
  });
  clearSearchCache();
  await notify(booking.tutorId, {
    type: "review", title: `New ${rating}-star review`, body: `${user.name} reviewed ${booking.listingTitle}.`, link: `/tutors/${booking.listingId}`,
  });
}
