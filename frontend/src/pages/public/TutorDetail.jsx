import { collection, limit, orderBy, query, where } from "firebase/firestore";
import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BookingForm } from "../../components/BookingForm";
import { ReportButton } from "../../components/ReportButton";
import { RichText } from "../../components/RichText";
import { Avatar, Badge, Button, buttonClass, Empty, Spinner, Stars } from "../../components/ui";
import { api } from "../../config/api";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";
import { openConversation } from "../../utils/conversations";
import { DAYS, formatDate, LEVELS, money, MODES } from "../../utils/format";

const PlaceMap = lazy(() => import("../../components/maps/PlaceMap"));

export function TutorDetail() {
  const { id } = useParams();
  const { user, profile, role } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true });
  const [run, busy] = useAction();
  const { data: reviews, loading: reviewsLoading, error: reviewsError } = useLive(() => query(collection(db, "reviews"), where("listingId", "==", id), orderBy("createdAt", "desc"), limit(20)), [id]);

  useEffect(() => {
    let current = true;
    setState({ loading: true });
    api.get(`/listings/${id}`).then((l) => current && setState({ l }), (error) => current && setState({ error }));
    return () => { current = false; };
  }, [id]);

  if (state.loading) return <Spinner />;
  if (state.error) {
    return <div className="mx-auto max-w-xl px-4 py-20"><Empty title="This lesson is not available" action={<Link to="/tutors" className={buttonClass()}>Find another tutor</Link>}>{state.error.message}</Empty></div>;
  }
  const { l } = state;
  const isOwner = profile?.uid === l.tutorId;
  const message = () => run(async () => {
    const chat = await openConversation(profile, { uid: l.tutorId, name: l.tutorName, photoURL: l.tutorPhotoURL });
    navigate(`/app/messages/${chat}`);
  });

  return (
    <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_380px] lg:px-8">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><Badge tone="violet">{l.categoryName}</Badge><Badge>{LEVELS[l.level]}</Badge><Badge>{MODES[l.mode]}</Badge><Stars value={l.ratingAvg} count={l.ratingCount} /></div>
        <h1 className="mt-4 text-3xl font-black sm:text-4xl">{l.title}</h1>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Avatar name={l.tutorName} src={l.tutorPhotoURL} size="h-12 w-12" /><b>{l.tutorName}</b>
          {!isOwner && (user ? <Button variant="outline" small busy={busy} onClick={message}>💬 Message</Button>
            : <Link to="/signin" state={{ from: `/tutors/${id}` }} className={buttonClass("outline", true)}>Sign in to message</Link>)}
          {!isOwner && <ReportButton targetType="listing" targetId={l.id} targetName={l.title} />}
        </div>
        {l.imageURL && <img src={l.imageURL} alt="" className="mt-6 max-h-96 w-full rounded-2xl object-cover" />}
        <section className="mt-8"><RichText html={l.descriptionHtml} /></section>
        <section className="mt-8 grid gap-8 sm:grid-cols-2">
          <div><h2 className="font-black">Topics</h2><div className="mt-3 flex flex-wrap gap-2">{l.subjects.map((s) => <Badge key={s} tone="rose">{s}</Badge>)}</div>
            {l.languages.length > 0 && <p className="mt-4 text-sm text-slate-600">Teaches in {l.languages.join(", ")}</p>}</div>
          <div><h2 className="font-black">Weekly hours</h2>
            <ul className="mt-3 space-y-1 text-sm text-slate-600">{l.availability.map((w, i) => <li key={i}>{DAYS[w.day]}: {w.from} to {w.to}</li>)}</ul></div>
        </section>
        {l.location && (
          <section className="mt-10"><h2 className="mb-3 text-xl font-black">Where you will meet</h2>
            <Suspense fallback={<Spinner />}><PlaceMap markers={[{ id: l.id, title: l.address || l.city, ...l.location }]} directions /></Suspense>
          </section>
        )}
        <section className="mt-10">
          <h2 className="text-xl font-black">Reviews</h2>
          {reviews?.length ? (
            <ul className="mt-4 space-y-4">{reviews.map((r) => (
              <li key={r.id} className="card"><p className="font-bold">{r.studentName} <span className="text-amber-700" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}</span></p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{r.comment}</p><p className="mt-1 text-xs text-slate-500">{formatDate(r.createdAt)}</p></li>))}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-500">{reviewsError ? "Reviews could not be loaded. Please refresh the page." : reviewsLoading ? "Loading reviews..." : "No reviews yet. Students can review a lesson after it is finished."}</p>}
        </section>
      </div>
      <aside className="card lg:sticky lg:top-24">
        <p className="text-3xl font-black text-rose-700">{money(l.pricePerHour)}{l.pricePerHour > 0 && <span className="text-sm text-slate-500"> / hour</span>}</p>
        {isOwner ? <Link to={`/app/listings/${l.id}`} className={`${buttonClass("outline")} mt-5 w-full`}>Edit this listing</Link>
          : !user ? <Link to="/signin" state={{ from: `/tutors/${id}` }} className={`${buttonClass()} mt-5 w-full`}>Sign in to book</Link>
          : role === "student" ? <BookingForm listing={l} />
          : <p className="mt-4 text-sm text-slate-500">Only student accounts can book lessons.</p>}
      </aside>
    </div>
  );
}
