import { Link } from "react-router-dom";
import { formatDateTime, money } from "../utils/format";
import { Status } from "./ui";

export const BookingRow = ({ booking: b, uid }) => (
  <li>
    <Link to={`/app/bookings/${b.id}`} className="card flex flex-wrap items-center justify-between gap-3 hover:border-rose-300">
      <div className="min-w-0"><p className="font-bold">{b.listingTitle}</p>
        <p className="text-sm text-slate-500">{formatDateTime(b.start)}, {b.duration} min with {b.tutorId === uid ? b.studentName : b.tutorName}</p></div>
      <div className="flex items-center gap-2"><span className="text-sm font-bold">{money(b.price)}</span><Status value={b.status} />{b.status === "confirmed" && <Status value={b.paymentStatus} />}</div>
    </Link>
  </li>
);
