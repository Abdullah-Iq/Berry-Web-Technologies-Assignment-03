import { doc } from "firebase/firestore";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, buttonClass, Empty, Field, Modal, PageHeader, Spinner, Status, Textarea } from "../../components/ui";
import { api } from "../../config/api";
import { auth, db } from "../../config/firebase";
import { openCheckout } from "../../config/paddle";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";
import { openConversation } from "../../utils/conversations";
import { formatDateTime, money, MODES, usd } from "../../utils/format";

const calendarLink = (b) => {
  const stamp = (t) => t.toDate().toISOString().replace(/[-:]|\.\d{3}/g, "");
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: `Berry: ${b.listingTitle}`, dates: `${stamp(b.start)}/${stamp(b.end)}` })}`;
};

export function BookingDetail() {
  const { id } = useParams();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { data: b, loading } = useLive(() => doc(db, "bookings", id), [id]);
  const [run, busy] = useAction();
  const [stopping, setStopping] = useState(null);
  const [reason, setReason] = useState("");
  const [review, setReview] = useState({ rating: 5, comment: "" });
  // Catches a payment finished in a closed tab, and a refund that Paddle has approved since.
  const needsSync = b?.paymentStatus === "refund-pending" || (b?.paymentStatus === "unpaid" && Boolean(b.transactionId));
  useEffect(() => {
    if (needsSync) api.post("/payments/sync", { bookingId: id }).catch(console.error);
  }, [id, needsSync]);
  if (loading) return <Spinner />;
  if (!b) return <Empty title="Booking not found" action={<Link to="/app/bookings" className={buttonClass()}>All bookings</Link>} />;

  const isTutor = b.tutorId === profile.uid;
  const other = isTutor ? { uid: b.studentId, name: b.studentName } : { uid: b.tutorId, name: b.tutorName };
  const started = b.start.toMillis() <= Date.now();
  const act = (action, message, why = "") => run(() => api.patch(`/bookings/${id}`, { action, reason: why }), message);
  // Paddle's "completed" message is only a hint: the server asks Paddle before marking anything paid.
  const confirmPaid = () => run(async () => {
    const { paymentStatus } = await api.post("/payments/sync", { bookingId: id });
    if (paymentStatus !== "paid") throw new Error("Paddle is still processing the payment. Refresh this page in a minute.");
  }, "Payment received. We have told your tutor.");
  const pay = () => run(async () => {
    const { transactionId } = await api.post("/payments/checkout", { bookingId: id });
    await openCheckout(transactionId, auth.currentUser.email, confirmPaid);
  });
  const chat = () => run(async () => navigate(`/app/messages/${await openConversation(profile, other)}`));
  const canStop = ["pending", "confirmed"].includes(b.status);
  const facts = [
    ["When", formatDateTime(b.start)], ["Length", `${b.duration} minutes`], ["Type", MODES[b.mode]], ["Price", money(b.price)],
    ...(b.mode === "in-person" ? [["Where", <>{b.place || "Ask the tutor"} <Link to={`/tutors/${b.listingId}`} className="block text-sm text-rose-600 underline">Map and directions</Link></>]] : []),
    [isTutor ? "Student" : "Tutor", other.name], ...(isTutor && b.phone ? [["Student's phone", b.phone]] : []),
  ];
  return (
    <>
      <PageHeader title={b.listingTitle} action={<div className="flex gap-2"><Status value={b.status} />{b.price > 0 && <Status value={b.paymentStatus} />}</div>} />
      <div className="card">
        <dl className="grid gap-4 sm:grid-cols-3">{facts.map(([k, v]) => <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
        {b.note && <p className="mt-5 border-t border-slate-100 pt-4 text-sm leading-6"><b>Student's note:</b> {b.note}</p>}
        {b.statusReason && <p className="mt-3 text-sm"><b>Reason:</b> {b.statusReason}</p>}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        {isTutor && b.status === "pending" && <Button busy={busy} onClick={() => act("confirm", "Lesson confirmed.")}>Confirm lesson</Button>}
        {!isTutor && b.status === "confirmed" && b.paymentStatus === "unpaid" && <Button busy={busy} onClick={pay}>Pay {money(b.price)}{b.chargeCents ? ` (${usd(b.chargeCents)})` : ""}</Button>}
        {["confirmed", "completed"].includes(b.status) && <Link to={`/app/classroom/${id}`} className={buttonClass("dark")}>Open classroom</Link>}
        {isTutor && b.status === "confirmed" && started && <Button variant="outline" busy={busy} onClick={() => act("complete", "Lesson completed.")}>Mark as completed</Button>}
        <Button variant="outline" disabled={busy} onClick={chat}>💬 Message {other.name.split(" ")[0]}</Button>
        {b.status === "confirmed" && <a href={calendarLink(b)} target="_blank" rel="noreferrer" className={buttonClass("outline")}>Add to Google Calendar</a>}
        {canStop && <Button variant="danger" disabled={busy} onClick={() => setStopping(isTutor && b.status === "pending" ? "decline" : "cancel")}>{isTutor && b.status === "pending" ? "Decline" : "Cancel lesson"}</Button>}
      </div>
      {!isTutor && b.status === "pending" && <p className="mt-4 text-sm text-slate-500">Waiting for {b.tutorName} to confirm. This page updates by itself.</p>}

      {!isTutor && b.status === "completed" && !b.reviewed && (
        <form className="card mt-8 space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/bookings/${id}/review`, review), "Thank you for your review."); }}>
          <h2 className="text-lg font-black">How was your lesson?</h2>
          <fieldset><legend className="text-sm font-bold">Rating</legend>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n} stars`} aria-pressed={review.rating === n} onClick={() => setReview({ ...review, rating: n })} className={`px-0.5 text-3xl ${n <= review.rating ? "text-amber-500" : "text-slate-300"}`}>★</button>
            ))}
          </fieldset>
          <Field label="Your review"><Textarea required minLength={5} maxLength={1000} value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} /></Field>
          <Button type="submit" busy={busy}>Post review</Button>
        </form>
      )}
      {stopping && (
        <Modal title={stopping === "decline" ? "Decline this request?" : "Cancel this lesson?"} onClose={() => setStopping(null)}>
          {b.paymentStatus === "paid" && <p className="mb-4 text-sm">The full payment will be refunded. This can take a few minutes.</p>}
          <Field label={`Reason (optional, ${other.name} will see it)`}><Textarea maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <Button variant="danger" className="mt-4" busy={busy} onClick={async () => { if (await act(stopping, "Done. The other person has been told.", reason)) setStopping(null); }}>{stopping === "decline" ? "Decline request" : "Cancel lesson"}</Button>
        </Modal>
      )}
    </>
  );
}
