import { collection, orderBy, query, where } from "firebase/firestore";
import { Link } from "react-router-dom";
import { Button, buttonClass, Empty, PageHeader, Spinner, Stars, Status } from "../../components/ui";
import { api } from "../../config/api";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";
import { money } from "../../utils/format";

export function MyListings() {
  const { uid } = useAuth().profile;
  const { data, loading, error } = useLive(() => query(collection(db, "listings"), where("tutorId", "==", uid), orderBy("createdAt", "desc")), [uid]);
  const [run, busy] = useAction();
  const add = <Link to="/app/listings/new" className={buttonClass()}>Add a listing</Link>;
  return (
    <>
      <PageHeader title="My listings" action={add}>Each listing is one subject or course you teach.</PageHeader>
      {loading ? <Spinner /> : error ? <Empty title="Listings could not be loaded">Please refresh the page.</Empty> : !data?.length ? <Empty title="You have no listings yet">Add one so students can find and book you.</Empty> : (
        <ul className="space-y-3">{data.map((l) => (
          <li key={l.id} className="card flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0"><p className="font-bold">{l.title}</p><p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">{money(l.pricePerHour)} / hour <Stars value={l.ratingAvg} count={l.ratingCount} /> <Status value={l.hidden ? "hidden" : l.status} /></p></div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/app/listings/${l.id}`} className={buttonClass("outline", true)}>Edit</Link>
              <Button variant="outline" small disabled={busy} onClick={() => run(() => api.patch(`/listings/${l.id}/status`, { status: l.status === "active" ? "paused" : "active" }))}>{l.status === "active" ? "Pause" : "Resume"}</Button>
              <Button variant="danger" small disabled={busy} onClick={() => window.confirm(`Delete “${l.title}”? This cannot be undone.`) && run(() => api.delete(`/listings/${l.id}`), "Listing deleted.")}>Delete</Button>
            </div>
          </li>))}
        </ul>
      )}
    </>
  );
}
