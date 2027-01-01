import { env } from "../config/env.js";
import { unavailable } from "../utils/httpError.js";
import { createCheckout, paddle, recordTransaction, refundPayment, syncPayment } from "../services/paymentService.js";

export const checkout = async (req, res) => res.json(await createCheckout(req.valid.bookingId, req.user));
export const sync = async (req, res) => res.json(await syncPayment(req.valid.bookingId, req.user));

/** Paddle calls this directly. The signature proves the request really came from Paddle. */
export async function webhook(req, res) {
  if (!env.paddle.webhookSecret) throw unavailable("The payment webhook is not set up.");
  let event;
  try {
    event = await paddle().webhooks.unmarshal(req.body.toString("utf8"), env.paddle.webhookSecret, req.headers["paddle-signature"] || "");
  } catch {
    return res.status(400).json({ error: { message: "Invalid webhook signature." } });
  }
  if (event.eventType === "transaction.completed") await recordTransaction(event.data);
  if (event.eventType === "adjustment.updated" && event.data.action === "refund") await refundPayment(event.data.transactionId);
  res.json({ received: true });
}
