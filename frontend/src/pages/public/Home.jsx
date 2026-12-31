import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buttonClass } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useCategories } from "../../hooks/useCategories";

const STEPS = [
  ["🔎", "Search in your own words", "Type a topic or a goal. Berry understands typos and meaning, not only exact words."],
  ["💬", "Talk before you book", "Message or call the tutor to check that you are a good fit."],
  ["📅", "Book a free time", "You only see times the tutor is really free, so lessons never clash."],
  ["🖊️", "Learn on one board", "Draw, write and solve problems together on a live whiteboard."],
];

export function Home() {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();
  const { categories } = useCategories();
  return (
    <>
      <section className="hero-grid border-b border-slate-200">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:py-28">
          <h1 className="text-4xl font-black tracking-tight sm:text-6xl">Find a tutor who <span className="gradient-text">fits you.</span></h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-600">Compare tutors across Pakistan by subject, price and free time. Chat, book, pay and learn without leaving Berry.</p>
          <form role="search" className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row"
            onSubmit={(e) => { e.preventDefault(); navigate(`/tutors?q=${encodeURIComponent(q)}`); }}>
            <input aria-label="What do you want to learn?" value={q} onChange={(e) => setQ(e.target.value)} maxLength={200}
              placeholder="What do you want to learn?" className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-5 py-3.5 shadow-sm" />
            <button type="submit" className={buttonClass("primary")}>Search tutors</button>
          </form>
        </div>
      </section>
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-black">Browse by subject</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((c) => (
              <Link key={c.id} to={`/tutors?category=${c.id}`} className="card hover:border-rose-300">
                <span aria-hidden="true" className="text-2xl">{c.icon}</span>
                <h3 className="mt-2 font-bold">{c.name}</h3><p className="mt-1 text-sm text-slate-500">{c.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-black">From question to lesson</h2>
        <ol className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {STEPS.map(([icon, title, text]) => (
            <li key={title} className="flex gap-4"><span aria-hidden="true" className="text-3xl">{icon}</span>
              <div><h3 className="font-bold">{title}</h3><p className="mt-1 leading-7 text-slate-600">{text}</p></div></li>
          ))}
        </ol>
      </section>
      {!user && (
        <section className="bg-slate-900 text-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-12 sm:px-6 lg:px-8">
            <div><h2 className="text-2xl font-black">Do you teach?</h2><p className="mt-2 text-slate-300">List your lessons, set your hours and let students come to you.</p></div>
            <Link to="/signup" className={buttonClass("primary")}>Become a tutor</Link>
          </div>
        </section>
      )}
    </>
  );
}
