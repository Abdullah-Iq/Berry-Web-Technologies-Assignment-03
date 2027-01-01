import { Environment, LogLevel, Paddle } from "@paddle/paddle-node-sdk";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";
import { env } from "../config/env.js";
import { badRequest, conflict, forbidden, notFound, unavailable } from "../utils/httpError.js";
import { formatPk } from "../utils/slots.js";
import { notify } from "./notificationService.js";

let client;
export function paddle() {
  if (!env.paddle.apiKey) throw unavailable("Payments are not set up on this server yet.");
  if (!env.paddle.apiKey.includes("_sdbx")) throw unavailable("Only Paddle sandbox keys are allowed in this project.");
  client ??= new Paddle(env.paddle.apiKey, { environment: Environment.sandbox, logLevel: LogLevel.error });
  return client;
}

// Paddle cannot charge in rupees, and its smallest charge is 70 US cents.
export const toUsdCents = (rupees) => (rupees === 0 ? 0 : Math.max(70, Math.round((rupees / env.paddle.pkrPerUsd) * 100)));

/**
 * Creates the transaction on the server, so the browser can never choose the price.
 * Paddle's own form collects the card, so card details never reach Berry.
 */
export async function createCheckout(bookingId, user) {
  const ref = db.doc(`bookings/${bookingId}`);
  const booking = (await ref.get()).data();
  if (!booking) throw notFound("Booking");
  if (booking.studentId !== user.uid) throw forbidden();
  if (booking.paymentStatus === "paid") throw conflict("This lesson is already paid for.");
  if (booking.status !== "confirmed") throw badRequest("The tutor must confirm the lesson before you pay.");
  if (booking.transactionId) {
    const existing = await paddle().transactions.get(booking.transactionId);
    if (["draft", "ready"].includes(existing.status)) return { transactionId: existing.id };
    if (["paid", "completed"].includes(existing.status)) {
      await recordTransaction(existing);
      throw conflict("You have already paid. This page will update in a moment.");
    }
  }
  const chargeCents = booking.chargeCents ?? toUsdCents(booking.price);
  const transaction = await paddle().transactions.create({
    customData: { bookingId },
    items: [{
      quantity: 1,
      price: {
        name: `${booking.duration}-minute lesson`,
        description: `${booking.duration} minutes with ${booking.tutorName}`,
        unitPrice: { amount: String(chargeCents), currencyCode: "USD" },
        taxMode: "internal", // the price already includes any tax
        quantity: { minimum: 1, maximum: 1 },
        product: { name: booking.listingTitle, taxCategory: "standard" },
      },
    }],
  }).catch((error) => {
    console.error("Paddle refused the transaction:", error.code, error.detail || error.message);
    throw unavailable("The payment service could not start the checkout. Please try again later.");
  });
  await ref.update({ transactionId: transaction.id, chargeCents });
  return { transactionId: transaction.id };
}

/**
 * Marks a booking paid. Called by both the booking page and the webhook, so it is
 * idempotent: the payment document id is the Paddle transaction id.
 */
export async function recordTransaction(transaction, refund = refundPayment) {
  const bookingId = transaction.customData?.bookingId;
  if (transaction.status !== "completed" || !bookingId) return { paid: false };
  // Only transactions made by this server count, not ones opened from a browser.
  if (transaction.origin !== "api") throw badRequest("This payment was not started by Berry.");
  const bookingRef = db.doc(`bookings/${bookingId}`);
  const paymentRef = db.doc(`payments/${transaction.id}`);

  const outcome = await db.runTransaction(async (tx) => {
    const [bookingSnap, paymentSnap] = await tx.getAll(bookingRef, paymentRef);
    if (!bookingSnap.exists) throw notFound("Booking");
    const booking = bookingSnap.data();
    if (paymentSnap.exists) return { paid: booking.paymentStatus === "paid" };
    if (Number(transaction.details?.totals.total) !== booking.chargeCents || transaction.currencyCode !== "USD") {
      throw badRequest("The amount paid does not match the booking.");
    }
    // Give the money back if the lesson was cancelled meanwhile, or was paid twice from two tabs.
    const duplicate = Boolean(booking.paymentId);
    const giveBack = duplicate || booking.status !== "confirmed";
    const status = giveBack ? "refund-pending" : "paid";
    tx.create(paymentRef, {
      bookingId, studentId: booking.studentId, tutorId: booking.tutorId, provider: "paddle",
      amount: booking.price, chargedCents: booking.chargeCents, chargedCurrency: "USD", status, createdAt: FieldValue.serverTimestamp(),
    });
    if (!duplicate) tx.update(bookingRef, { paymentStatus: status, paymentId: transaction.id });
    return { first: true, giveBack, booking, paid: duplicate || !giveBack };
  });

  if (outcome.giveBack) await refund(transaction.id);
  else if (outcome.first) {
    const { booking } = outcome;
    await notify(booking.tutorId, {
      type: "payment", title: "Lesson paid",
      body: `${booking.studentName} paid Rs ${booking.price} for ${booking.listingTitle} on ${formatPk(booking.start.toDate())}.`,
      link: `/app/bookings/${bookingId}`,
    });
  }
  return { paid: outcome.paid };
}

/**
 * Brings a booking in line with Paddle. The browser only says "please check": the server
 * asks Paddle itself, so a faked success message changes nothing. It also works without
 * the webhook, which cannot reach a server running on localhost.
 */
export async function syncPayment(bookingId, user) {
  const ref = db.doc(`bookings/${bookingId}`);
  const booking = (await ref.get()).data();
  if (!booking) throw notFound("Booking");
  if (!booking.participants.includes(user.uid)) throw forbidden();
  if (booking.paymentStatus === "refund-pending") await refundPayment(booking.paymentId);
  else if (booking.paymentStatus === "unpaid" && booking.transactionId) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const transaction = await paddle().transactions.get(booking.transactionId);
      if (transaction.status !== "paid") { await recordTransaction(transaction); break; }
      await new Promise((done) => { setTimeout(done, 1000); }); // "paid" becomes "completed" within a second or so
    }
  }
  return { paymentStatus: (await ref.get()).get("paymentStatus") };
}

const REFUND_STATUS = { approved: "refunded", rejected: "refund-rejected" };

/** Asks for a full refund, or checks on one already asked for. Safe to call again at any time. */
export async function refundPayment(paymentId) {
  const ref = db.doc(`payments/${paymentId}`);
  const payment = (await ref.get()).data();
  if (!payment || payment.status === "refunded") return;
  const save = async (status) => {
    const bookingRef = db.doc(`bookings/${payment.bookingId}`);
    await ref.update({ status, ...(status === "refunded" && { refundedAt: FieldValue.serverTimestamp() }) });
    if ((await bookingRef.get()).get("paymentId") === paymentId) await bookingRef.update({ paymentStatus: status });
  };
  // Saved first: if Paddle cannot be reached now, opening the booking later tries again.
  if (payment.status !== "refund-pending") await save("refund-pending");
  const [existing] = await paddle().adjustments.list({ transactionId: [paymentId], action: "refund" }).next();
  const adjustment = existing || await paddle().adjustments.create({
    action: "refund", type: "full", transactionId: paymentId, reason: "Lesson cancelled",
  });
  if (REFUND_STATUS[adjustment.status]) await save(REFUND_STATUS[adjustment.status]);
}
