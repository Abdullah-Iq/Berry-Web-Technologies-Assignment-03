import { collection, limit, orderBy, query, where } from "firebase/firestore";
import { Link } from "react-router-dom";
import { BookingRow } from "../../components/BookingRow";
import { buttonClass, Empty, PageHeader, Spinner } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import { useLive } from "../../hooks/useLive";

export function Dashboard() {
  const { profile, role } = useAuth();
  const { uid } = profile;
  const { data: bookings, loading, error } = useLive(() => query(collection(db, "bookings"), where("participants", "array-contains", uid), orderBy("start", "desc"), limit(50)), [uid]);
  const { data: tasks } = useLive(() => query(collection(db, "tasks"), where("userId", "==", uid), orderBy("createdAt", "desc"), limit(50)), [uid]);
  const { conversations } = useNotifications();
  if (loading) return <Spinner />;
  if (error) return <Empty title="Your dashboard could not be loaded">Please refresh the page.</Empty>;
  const all = bookings || [];
  const upcoming = all.filter((b) => ["pending", "confirmed"].includes(b.status) && b.end.toMillis() > Date.now()).reverse();
  const tutor = role === "tutor";
  const waiting = tutor ? all.filter((b) => b.status === "pending").length : all.filter((b) => b.status === "confirmed" && b.paymentStatus === "unpaid").length;
  const figures = [
    [upcoming.length, "Upcoming lessons", "/app/bookings"],
    [waiting, tutor ? "Requests to answer" : "Lessons to pay for", "/app/bookings"],
    [conversations.reduce((n, c) => n + (c.unread[uid] || 0), 0), "Unread messages", "/app/messages"],
    [(tasks || []).filter((t) => !t.done).length, "Planner tasks left", "/app/planner"],
  ];
  return (
    <>
      <PageHeader title={`Hello, ${profile.displayName.split(" ")[0]}`} action={<Link to={tutor ? "/app/listings/new" : "/tutors"} className={buttonClass()}>{tutor ? "Add a listing" : "Find a tutor"}</Link>} />
      <div className="card grid grid-cols-2 gap-y-6 md:grid-cols-4">
        {figures.map(([n, label, to]) => <Link key={label} to={to} className="group px-2"><p className="text-3xl font-black">{n}</p><p className="text-sm text-slate-500 group-hover:text-rose-700">{label}</p></Link>)}
      </div>
      <h2 className="mb-3 mt-8 text-lg font-black">Coming up</h2>
      {upcoming.length ? <ul className="space-y-3">{upcoming.slice(0, 5).map((b) => <BookingRow key={b.id} booking={b} uid={uid} />)}</ul>
        : <Empty title="No upcoming lessons">{tutor ? "New requests from students will appear here." : "Search for a tutor and request a time that suits you."}</Empty>}
    </>
  );
}
