import Stripe from "stripe";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";
import { env } from "../config/env.js";
import { badRequest, conflict, forbidden, notFound, unavailable } from "../utils/httpError.js";
import { formatPk } from "../utils/slots.js";
import { notify } from "./notificationService.js";

let client;
export function stripe() {
  if (!env.stripe.secretKey) throw unavailable("Payments are not set up on this server yet.");
  if (!env.stripe.secretKey.startsWith("sk_test_")) throw unavailable("Only Stripe test keys are allowed in this project.");
  client ??= new Stripe(env.stripe.secretKey);
  return client;
}

/** Stripe hosts the card form, so card details never reach Berry. */
export async function createCheckout(bookingId, user) {
  const ref = db.doc(`bookings/${bookingId}`);
  const booking = (await ref.get()).data();
  if (!booking) throw notFound("Booking");
  if (booking.studentId !== user.uid) throw forbidden();
  if (booking.paymentStatus === "paid") throw conflict("This lesson is already paid for.");
  if (booking.status !== "confirmed") throw badRequest("The tutor must confirm the lesson before you pay.");
  if (booking.checkoutSessionId) {
    const existing = await stripe().checkout.sessions.retrieve(booking.checkoutSessionId);
    if (existing.status === "open") return existing.url;
  }
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    client_reference_id: bookingId,
    metadata: { bookingId },
    line_items: [{
      quantity: 1,
      price_data: {
        currency: env.stripe.currency,
        unit_amount: booking.price * 100,
        product_data: { name: booking.listingTitle, description: `${booking.duration} minutes with ${booking.tutorName}` },
      },
    }],
    success_url: `${env.clientUrl}/app/payments/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.clientUrl}/app/bookings/${bookingId}`,
  });
  await ref.update({ checkoutSessionId: session.id });
  return session.url;
}

/**
 * Marks a booking paid. Called by both the success page and the webhook, so it is
 * idempotent: the payment document id is the Stripe session id.
 */
export async function recordPaidSession(session, refund = refundPayment) {
  if (session.payment_status !== "paid") return { paid: false, bookingId: session.metadata?.bookingId };
  const bookingId = session.metadata?.bookingId;
  if (!bookingId) throw badRequest("This payment is not linked to a booking.");
  const bookingRef = db.doc(`bookings/${bookingId}`);
  const paymentRef = db.doc(`payments/${session.id}`);

  const outcome = await db.runTransaction(async (tx) => {
    const [bookingSnap, paymentSnap] = await tx.getAll(bookingRef, paymentRef);
    if (!bookingSnap.exists) throw notFound("Booking");
    if (paymentSnap.exists) return { first: false };
    const booking = bookingSnap.data();
    if (session.amount_total !== booking.price * 100 || session.currency !== env.stripe.currency) {
      throw badRequest("The amount paid does not match the booking.");
    }
    // The lesson may have been cancelled while the student was on Stripe's page.
    const late = booking.status !== "confirmed";
    tx.create(paymentRef, {
      bookingId, studentId: booking.studentId, tutorId: booking.tutorId,
      amount: booking.price, currency: session.currency, provider: "stripe",
      paymentIntentId: session.payment_intent, status: late ? "refund-pending" : "paid", createdAt: FieldValue.serverTimestamp(),
    });
    tx.update(bookingRef, { paymentStatus: late ? "refund-pending" : "paid", paymentId: session.id });
    return { first: true, late, booking };
  });

  if (outcome.late) await refund(session.id);
  else if (outcome.first) {
    const { booking } = outcome;
    await notify(booking.tutorId, {
      type: "payment", title: "Lesson paid",
      body: `${booking.studentName} paid Rs ${booking.price} for ${booking.listingTitle} on ${formatPk(booking.start.toDate())}.`,
      link: `/app/bookings/${bookingId}`,
    });
  }
  return { paid: !outcome.late, bookingId };
}

export async function verifyCheckout(sessionId, user) {
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  const booking = await db.doc(`bookings/${session.metadata?.bookingId || "none"}`).get();
  if (booking.get("studentId") !== user.uid) throw forbidden();
  return recordPaidSession(session);
}

export async function refundPayment(paymentId) {
  const ref = db.doc(`payments/${paymentId}`);
  const payment = (await ref.get()).data();
  if (!payment || payment.status === "refunded") return;
  await stripe().refunds.create({ payment_intent: payment.paymentIntentId }, { idempotencyKey: `refund_${paymentId}` });
  await Promise.all([
    ref.update({ status: "refunded", refundedAt: FieldValue.serverTimestamp() }),
    db.doc(`bookings/${payment.bookingId}`).update({ paymentStatus: "refunded" }),
  ]);
}
