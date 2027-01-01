import { initializePaddle } from "@paddle/paddle-js";

let paddle;
let onPaid;

/** Opens Paddle's own card form on top of the page. Card details go to Paddle, never to Berry. */
export async function openCheckout(transactionId, email, whenPaid) {
  const token = import.meta.env.VITE_PADDLE_CLIENT_TOKEN || "";
  if (!token.startsWith("test_")) throw new Error("Payments are not set up on this site yet.");
  onPaid = whenPaid;
  paddle ??= await initializePaddle({
    environment: "sandbox",
    token,
    eventCallback: (event) => { if (event.name === "checkout.completed") onPaid?.(); },
  });
  if (!paddle) throw new Error("The payment form could not be loaded. Please check your connection.");
  paddle.Checkout.open({ transactionId, customer: { email }, settings: { displayMode: "overlay", theme: "light", showAddDiscounts: false } });
}
