import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Empty, PageHeader, Spinner } from "../../components/ui";
import { api } from "../../config/api";
import { money } from "../../utils/format";

export function Overview() {
  const [state, setState] = useState({});
  useEffect(() => { api.get("/admin/stats").then((s) => setState({ s }), (error) => setState({ error })); }, []);
  if (state.error) return <Empty title="Figures could not be loaded">{state.error.message}</Empty>;
  if (!state.s) return <Spinner />;
  const { s } = state;
  const rows = [
    ["Needs attention", [[s.openReports, "Open reports", "/admin/reports"], [s.newMessages, "New contact messages", "/admin/inbox"]]],
    ["People", [[s.users, "Accounts", "/admin/users"], [s.tutors, "Tutors", "/admin/users"]]],
    ["Activity", [[s.listings, "Live listings", "/admin/listings"], [s.bookings, "Bookings", "/admin/bookings"], [s.completed, "Lessons completed", "/admin/bookings"], [money(s.revenue || 0).replace("Free", "Rs 0"), "Paid in test mode", "/admin/bookings"]]],
  ];
  return (
    <>
      <PageHeader title="Admin overview" />
      <div className="space-y-5">{rows.map(([title, figures]) => (
        <section key={title} className="card"><h2 className="font-black">{title}</h2>
          <div className="mt-4 grid grid-cols-2 gap-5 md:grid-cols-4">{figures.map(([n, label, to]) => <Link key={label} to={to} className="group"><p className="text-3xl font-black">{n}</p><p className="text-sm text-slate-500 group-hover:text-rose-700">{label}</p></Link>)}</div>
        </section>))}
      </div>
    </>
  );
}
