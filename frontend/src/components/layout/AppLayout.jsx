import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Avatar, Button } from "../ui";
import { Brand } from "./Brand";
import { NotificationBell } from "./NotificationBell";

const COMMON = [["/app/bookings", "📅", "Bookings"], ["/app/messages", "💬", "Messages"], ["/app/planner", "✅", "Study planner"]];
const MENUS = {
  student: [["/app", "🏠", "Dashboard"], ["/tutors", "🔎", "Find tutors"], ...COMMON, ["/articles", "📚", "Learn"], ["/app/settings", "⚙️", "Profile & settings"]],
  tutor: [["/app", "🏠", "Dashboard"], ["/app/listings", "🎓", "My listings"], ...COMMON, ["/app/articles", "✍️", "My articles"], ["/app/settings", "⚙️", "Profile & settings"]],
  admin: [
    ["/admin", "📊", "Overview"], ["/admin/users", "👥", "Users"], ["/admin/listings", "🎓", "Listings"], ["/admin/categories", "🗂️", "Categories"],
    ["/admin/bookings", "📅", "Bookings"], ["/admin/reports", "🚩", "Reports"], ["/admin/inbox", "✉️", "Contact inbox"], ["/admin/activity", "📜", "Activity"],
    ["/app/messages", "💬", "Messages"], ["/app/settings", "⚙️", "Profile & settings"],
  ],
};

export function AppLayout() {
  const { profile, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className={`${open ? "block" : "hidden"} fixed inset-0 top-[61px] z-[1000] overflow-auto border-r border-slate-200 bg-white p-4 lg:sticky lg:top-0 lg:block lg:h-screen`}>
        <div className="hidden px-2 pb-5 lg:block"><Brand /></div>
        <nav aria-label="Dashboard" className="space-y-1">
          {MENUS[profile.role].map(([to, icon, label]) => (
            <NavLink key={to} to={to} end={to === "/app" || to === "/admin"}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${isActive ? "bg-rose-50 text-rose-700" : "text-slate-600 hover:bg-slate-100"}`}>
              <span aria-hidden="true">{icon}</span>{label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-6 border-t border-slate-200 pt-4">
          <div className="flex items-center gap-3 px-2">
            <Avatar name={profile.displayName} src={profile.photoURL} />
            <div className="min-w-0"><p className="truncate text-sm font-bold">{profile.displayName}</p><p className="text-xs capitalize text-slate-500">{profile.role}</p></div>
          </div>
          <Button variant="ghost" className="mt-3 w-full" onClick={logout}>Sign out</Button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-[1001] flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 lg:justify-end lg:px-8">
          <div className="lg:hidden"><Brand /></div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button type="button" className="rounded-lg border border-slate-200 px-3 py-2 lg:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>☰</button>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 lg:px-8"><Outlet /></main>
      </div>
    </div>
  );
}
