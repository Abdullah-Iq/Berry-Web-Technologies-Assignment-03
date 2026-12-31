import { env } from "../config/env.js";
import { unavailable } from "../utils/httpError.js";
import { createCheckout, recordPaidSession, stripe, verifyCheckout } from "../services/paymentService.js";

export const checkout = async (req, res) => res.json({ url: await createCheckout(req.valid.bookingId, req.user) });
export const verify = async (req, res) => res.json(await verifyCheckout(req.valid.sessionId, req.user));

/** Stripe calls this directly. The signature proves the request really came from Stripe. */
export async function webhook(req, res) {
  if (!env.stripe.webhookSecret) throw unavailable("The payment webhook is not set up.");
  let event;
  try {
    event = stripe().webhooks.constructEvent(req.body, req.headers["stripe-signature"], env.stripe.webhookSecret);
  } catch {
    return res.status(400).json({ error: { message: "Invalid webhook signature." } });
  }
  if (event.type === "checkout.session.completed") await recordPaidSession(event.data.object);
  res.json({ received: true });
}
