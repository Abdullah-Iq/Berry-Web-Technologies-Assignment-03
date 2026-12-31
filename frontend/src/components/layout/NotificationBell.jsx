import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useNotifications } from "../../context/NotificationContext";
import { formatDateTime } from "../../utils/format";

export function NotificationBell() {
  const { items, unread, markRead, markAllRead, remove } = useNotifications();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const visit = (n) => {
    if (!n.read) markRead(n.id);
    setOpen(false);
    navigate(n.link);
  };
  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Notifications, ${unread} unread`}
        className="relative rounded-xl border border-slate-200 bg-white p-2 hover:bg-slate-100">
        <span aria-hidden="true">🔔</span>
        {unread > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="font-bold">Notifications</h2>
              {unread > 0 && <button type="button" onClick={markAllRead} className="text-xs font-bold text-rose-700">Mark all read</button>}
            </div>
            <ul className="max-h-96 overflow-auto">
              {items.length === 0 && <li className="p-6 text-center text-sm text-slate-500">You are all caught up.</li>}
              {items.map((n) => (
                <li key={n.id} className={`flex items-start gap-2 border-b border-slate-100 ${n.read ? "" : "bg-rose-50/60"}`}>
                  <button type="button" onClick={() => visit(n)} className="min-w-0 flex-1 px-4 py-3 text-left">
                    <span className="block text-sm font-bold">{n.title}</span>
                    <span className="block break-words text-sm text-slate-600">{n.body}</span>
                    <span className="text-xs text-slate-500">{formatDateTime(n.createdAt)}</span>
                  </button>
                  <button type="button" onClick={() => remove(n.id)} aria-label={`Delete notification: ${n.title}`} className="p-3 text-slate-500 hover:text-rose-700">✕</button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
