import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Empty, PageHeader, Select, Spinner, Status } from "../../components/ui";
import { api } from "../../config/api";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { formatDateTime, money } from "../../utils/format";

/** One paged table for every admin list. "replace" swaps in a row the server just changed. */
function AdminList({ title, intro, collection, columns }) {
  const [rows, setRows] = useState(null);
  const [next, setNext] = useState(null);
  const [failed, setFailed] = useState(false);
  const [run, busy] = useAction();
  const load = (after) => run(async () => {
    const page = await api.get(`/admin/list/${collection}`, { params: { limit: 15, after } });
    setRows((old) => [...(after ? old : []), ...page.results]);
    setNext(page.next);
  });
  useEffect(() => { setFailed(false); load().then((ok) => ok || setFailed(true)); }, [collection]);
  const change = (path, body, message) => run(async () => {
    const updated = await api.patch(path, body);
    setRows((old) => old.map((r) => (r.id === updated.id ? updated : r)));
  }, message);
  return (
    <>
      <PageHeader title={title}>{intro}</PageHeader>
      {failed ? <Empty title="This list could not be loaded">Please refresh the page.</Empty> : !rows ? <Spinner /> : rows.length === 0 ? <Empty title="Nothing here yet" /> : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500"><tr>{columns.map(([name]) => <th key={name} scope="col" className="px-4 py-3">{name}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.id} className="align-top">{columns.map(([name, render]) => <td key={name} className="px-4 py-3">{render(row, change, busy)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {next && <div className="mt-5 text-center"><Button variant="outline" busy={busy} onClick={() => load(next)}>Load more</Button></div>}
    </>
  );
}
const joined = ["Date", (r) => <span className="whitespace-nowrap">{formatDateTime(r.createdAt)}</span>];
const ROLES = ["student", "tutor", "admin"].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }));

export function Users() {
  const { profile } = useAuth();
  return (
    <AdminList title="Users" collection="users" columns={[
      ["Name", (u) => <><b>{u.displayName}</b><br /><span className="text-slate-500">{u.email}</span></>],
      ["Role", (u, change, busy) => <div className="w-32"><Select aria-label={`Role of ${u.displayName}`} isSearchable={false} isDisabled={busy || u.id === profile.uid} menuPosition="fixed" options={ROLES} value={u.role}
        onChange={(role) => window.confirm(`Make ${u.displayName} ${role === "admin" ? "an admin" : `a ${role}`}?`) && change(`/admin/users/${u.id}`, { role }, "Role changed.")} /></div>],
      ["Status", (u) => <Status value={u.status} />],
      joined,
      ["Action", (u, change, busy) => u.id !== profile.uid && (u.status === "active"
        ? <Button variant="danger" small disabled={busy} onClick={() => window.confirm(`Suspend ${u.displayName}? They will be signed out.`) && change(`/admin/users/${u.id}`, { status: "suspended" }, "User suspended.")}>Suspend</Button>
        : <Button variant="outline" small disabled={busy} onClick={() => change(`/admin/users/${u.id}`, { status: "active" }, "User restored.")}>Restore</Button>)],
    ]} />
  );
}
export const Listings = () => (
  <AdminList title="Listings" intro="Hide anything that breaks the rules. The tutor is told." collection="listings" columns={[
    ["Listing", (l) => <><b>{l.title}</b><br /><span className="text-slate-500">{l.tutorName}, {l.categoryName}</span></>],
    ["Price", (l) => money(l.pricePerHour)], ["Status", (l) => <Status value={l.hidden ? "hidden" : l.status} />], joined,
    ["Action", (l, change, busy) => <Button variant={l.hidden ? "outline" : "danger"} small disabled={busy} onClick={() => {
      const reason = l.hidden ? "" : window.prompt("Why are you hiding this listing? The tutor will see this.");
      if (reason !== null) change(`/admin/listings/${l.id}`, { hidden: !l.hidden, reason }, "Listing updated.");
    }}>{l.hidden ? "Restore" : "Hide"}</Button>],
  ]} />
);
export const Bookings = () => (
  <AdminList title="Bookings" collection="bookings" columns={[
    ["Lesson", (b) => <><b>{b.listingTitle}</b><br /><span className="text-slate-500">{b.studentName} with {b.tutorName}</span></>],
    ["When", (b) => formatDateTime(b.start)], ["Price", (b) => money(b.price)], ["Status", (b) => <Status value={b.status} />], ["Payment", (b) => <Status value={b.paymentStatus} />],
  ]} />
);
const REPORT_LINKS = { listing: "/tutors/", article: "/articles/" };
export const Reports = () => (
  <AdminList title="Reports" collection="reports" columns={[
    ["Reported", (r) => <><b>{r.targetName}</b><br />{REPORT_LINKS[r.targetType] ? <Link className="text-rose-700" to={REPORT_LINKS[r.targetType] + r.targetId}>View {r.targetType}</Link> : r.targetType}</>],
    ["Reason", (r) => <span className="break-words">{r.reason}<br /><span className="text-slate-500">from {r.reporterName}</span></span>], ["Status", (r) => <Status value={r.status} />], joined,
    ["Action", (r, change, busy) => r.status === "open" && <div className="flex gap-2">
      <Button variant="outline" small disabled={busy} onClick={() => change(`/admin/reports/${r.id}`, { status: "resolved" }, "Report resolved.")}>Resolve</Button>
      <Button variant="ghost" small disabled={busy} onClick={() => change(`/admin/reports/${r.id}`, { status: "dismissed" }, "Report dismissed.")}>Dismiss</Button></div>],
  ]} />
);
export const Inbox = () => (
  <AdminList title="Contact inbox" collection="contactMessages" columns={[
    ["From", (m) => <><b>{m.name}</b><br /><a className="text-rose-700" href={`mailto:${m.email}`}>{m.email}</a><br />{m.phone}</>],
    ["Message", (m) => <><b>{m.subject}</b><p className="mt-1 max-w-md whitespace-pre-wrap break-words">{m.message}</p></>], ["Status", (m) => <Status value={m.status} />], joined,
    ["Action", (m, change, busy) => m.status === "new" && <Button variant="outline" small disabled={busy} onClick={() => change(`/admin/contact-messages/${m.id}`, {}, "Marked as read.")}>Mark read</Button>],
  ]} />
);
export const Activity = () => (
  <AdminList title="Activity" intro="Every change made by an admin." collection="auditLogs" columns={[joined, ["Admin", (a) => a.actorName], ["Action", (a) => a.action], ["Target", (a) => <code className="text-xs">{a.target}</code>], ["Details", (a) => a.details]]} />
);
