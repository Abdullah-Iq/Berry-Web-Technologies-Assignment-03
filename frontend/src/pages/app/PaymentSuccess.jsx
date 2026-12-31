import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass, Empty, Spinner } from "../../components/ui";
import { api } from "../../config/api";

/** Reaching this page proves nothing by itself: the server asks Stripe whether the money arrived. */
export function PaymentSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") || "";
  const [state, setState] = useState(null);
  useEffect(() => {
    api.post("/payments/verify", { sessionId }).then(setState, (e) => setState({ error: e.message }));
  }, [sessionId]);
  if (!state) return <Spinner label="Checking your payment…" />;
  const to = state.bookingId ? `/app/bookings/${state.bookingId}` : "/app/bookings";
  return (
    <Empty title={state.paid ? "Payment received" : "Payment not confirmed"} action={<Link to={to} className={buttonClass()}>View booking</Link>}>
      {state.paid ? "Your lesson is paid for. We have told your tutor." : state.error || "Your lesson is not marked as paid. If money was taken after a cancellation, it is being refunded."}
    </Empty>
  );
}
