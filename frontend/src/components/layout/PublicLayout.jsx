import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { buttonClass } from "../ui";
import { Brand } from "./Brand";
import { NotificationBell } from "./NotificationBell";

const LINKS = [["/", "Home"], ["/tutors", "Find tutors"], ["/articles", "Learn"], ["/about", "About"], ["/contact", "Contact"]];
const linkClass = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold hover:text-rose-600 ${isActive ? "text-rose-600" : ""}`;

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  const account = user ? (
    <Link to="/app" className={buttonClass("dark")}>My dashboard</Link>
  ) : (
    <>
      <NavLink to="/signin" className={linkClass}>Sign in</NavLink>
      <Link to="/signup" className={buttonClass("dark")}>Get started</Link>
    </>
  );
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-[1000] border-b border-slate-200 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8" aria-label="Main">
          <Brand />
          <div className="hidden items-center gap-2 lg:flex">
            {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkClass}>{label}</NavLink>)}
            {user && <NotificationBell />}
            {account}
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            {user && <NotificationBell />}
            <button type="button" className="rounded-lg border border-slate-200 px-3 py-2" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(!open)}>☰</button>
          </div>
        </nav>
        {open && (
          <div className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3 lg:hidden">
            {LINKS.map(([to, label]) => <NavLink key={to} to={to} end={to === "/"} className={linkClass}>{label}</NavLink>)}
            {account}
          </div>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-8 px-4 py-10 text-sm text-slate-500 sm:px-6 lg:px-8">
          <div className="max-w-md"><Brand /><p className="mt-3 leading-6">Find a tutor who fits your subject, budget and schedule, then learn together in one place.</p></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-6">
            {LINKS.map(([to, label]) => <Link key={to} to={to} className="hover:text-rose-600">{label}</Link>)}
          </nav>
        </div>
        <p className="pb-6 text-center text-xs text-slate-500">© {new Date().getFullYear()} Berry</p>
      </footer>
    </div>
  );
}
