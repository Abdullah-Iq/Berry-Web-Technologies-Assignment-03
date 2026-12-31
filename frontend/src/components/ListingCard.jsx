import { Link } from "react-router-dom";
import { LEVELS, money, MODES } from "../utils/format";
import { Avatar, Badge, Stars } from "./ui";

const STAGES = { keyword: ["Exact words", "slate"], fuzzy: ["Similar spelling", "amber"], semantic: ["Similar meaning", "violet"] };

export const ListingCard = ({ listing: l }) => (
  <article className="card relative flex flex-col overflow-hidden transition hover:border-rose-300 hover:shadow-md">
    {l.imageURL && <img src={l.imageURL} alt="" loading="lazy" className="-mx-5 -mt-5 mb-4 h-36 w-[calc(100%+2.5rem)] max-w-none object-cover" />}
    <div className="flex items-start justify-between gap-3"><Badge tone="violet">{l.categoryName}</Badge><Stars value={l.ratingAvg} count={l.ratingCount} /></div>
    <h3 className="mt-3 text-lg font-bold leading-snug">
      <Link to={`/tutors/${l.id}`} className="after:absolute after:inset-0">{l.title}</Link>
    </h3>
    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">{l.descriptionText}</p>
    <p className="mt-3 text-xs text-slate-500">{MODES[l.mode]}{l.city && `, ${l.city}`} · {LEVELS[l.level]}</p>
    {l.match && (
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Why this matched">
        {Object.entries(l.match.stages).map(([stage, { rank }]) => <Badge key={stage} tone={STAGES[stage][1]}>{STAGES[stage][0]} #{rank}</Badge>)}
        <Badge tone="green">Match {Math.round(l.match.score * 100)}%</Badge>
      </div>
    )}
    <div className="mt-auto pt-4"><div className="flex items-center justify-between border-t border-slate-100 pt-4">
      <span className="flex min-w-0 items-center gap-2 text-sm font-semibold"><Avatar name={l.tutorName} src={l.tutorPhotoURL} size="h-8 w-8" /><span className="truncate">{l.tutorName}</span></span>
      <span className="shrink-0 font-black text-rose-700">{money(l.pricePerHour)}{l.pricePerHour > 0 && <span className="text-xs font-semibold text-slate-500"> / hour</span>}</span>
    </div></div>
  </article>
);
