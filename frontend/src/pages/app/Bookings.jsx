import { collection, limit, orderBy, query, where } from "firebase/firestore";
import { useState } from "react";
import { BookingRow } from "../../components/BookingRow";
import { Button, Empty, PageHeader, Select, Spinner } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useLive } from "../../hooks/useLive";

const STATUSES = ["pending", "confirmed", "completed", "cancelled", "declined"];
export function Bookings() {
  const { uid } = useAuth().profile;
  const [count, setCount] = useState(20);
  const [status, setStatus] = useState([]);
  const { data, loading, error } = useLive(() => query(collection(db, "bookings"), where("participants", "array-contains", uid), orderBy("start", "desc"), limit(count)), [uid, count]);
  const shown = (data || []).filter((b) => !status.length || status.includes(b.status));
  return (
    <>
      <PageHeader title="Bookings" action={<div className="w-72"><Select isMulti aria-label="Filter by status" placeholder="Any status" options={STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} value={status} onChange={setStatus} /></div>} />
      {loading ? <Spinner /> : error ? <Empty title="Bookings could not be loaded">Please refresh the page.</Empty>
        : shown.length ? <ul className="space-y-3">{shown.map((b) => <BookingRow key={b.id} booking={b} uid={uid} />)}</ul> : <Empty title="No bookings to show" />}
      {data?.length === count && <div className="mt-6 text-center"><Button variant="outline" onClick={() => setCount(count + 20)}>Load more</Button></div>}
    </>
  );
}
