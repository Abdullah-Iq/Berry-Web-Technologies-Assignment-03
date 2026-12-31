import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ListingCard } from "../../components/ListingCard";
import { Button, Empty, Field, Input, Select, Spinner } from "../../components/ui";
import { api } from "../../config/api";
import { useCategories } from "../../hooks/useCategories";
import { DAYS, LEVELS, money } from "../../utils/format";

const PlaceMap = lazy(() => import("../../components/maps/PlaceMap"));
const SORTS = [["relevance", "Best match"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["newest", "Newest"], ["rating", "Highest rated"]]
  .map(([value, label]) => ({ value, label }));
const STRATEGIES = [["hybrid", "All methods"], ["keyword", "Exact words"], ["fuzzy", "Similar spelling"], ["semantic", "Similar meaning"]];
const SEMANTIC_NOTES = {
  "not-configured": "Meaning-based search is not switched on for this server, so these results use words and spelling only.",
  failed: "Meaning-based search is unavailable right now, so these results use words and spelling only.",
};

export function Tutors() {
  // The address bar holds the whole search, so results can be shared and the Back button works.
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [state, setState] = useState({ loading: true });
  const [showMap, setShowMap] = useState(false);
  const [showFilters, setShowFilters] = useState(false); // phones only; always open on wide screens
  const { options } = useCategories();
  const navigate = useNavigate();
  const key = params.toString();
  const get = (name) => params.get(name) || "";

  useEffect(() => { setQ(params.get("q") || ""); }, [key]);
  useEffect(() => {
    let current = true; // ignore answers to an older search
    setState((s) => ({ ...s, loading: true }));
    api.get("/listings/search", { params: Object.fromEntries(new URLSearchParams(key)) })
      .then((data) => current && setState({ data, loading: false }))
      .catch((error) => current && setState({ error, loading: false }));
    return () => { current = false; };
  }, [key]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    if (!("page" in changes)) next.delete("page");
    Object.entries(changes).forEach(([k, v]) => (v === "" || v === undefined ? next.delete(k) : next.set(k, v)));
    setParams(next);
  };
  const { data, error, loading } = state;
  const strategy = get("strategy") || "hybrid";
  const corrections = Object.entries(data?.corrections || {});
  const markers = (data?.results || []).filter((l) => l.location).map((l) => ({ id: l.id, title: `${l.title}, ${money(l.pricePerHour)}`, ...l.location }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-black">Find a tutor</h1>
      <form role="search" className="mt-5 flex gap-3" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() }); }}>
        <input aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={200} className="field !mt-0 flex-1" placeholder="Try “help with my coding interview” or “chemstry”" />
        <Button type="submit">Search</Button>
      </form>
      {get("q") && (
        <fieldset className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <legend className="sr-only">Search method</legend>
          {STRATEGIES.map(([value, label]) => (
            <button key={value} type="button" aria-pressed={strategy === value} onClick={() => update({ strategy: value === "hybrid" ? "" : value })}
              className={`rounded-full border px-3 py-1.5 font-semibold ${strategy === value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white hover:bg-slate-100"}`}>{label}</button>
          ))}
        </fieldset>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[260px_1fr]">
        <Button variant="outline" className="lg:hidden" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>{showFilters ? "Hide filters" : "Filters"}</Button>
        <aside className={`card space-y-4 lg:block ${showFilters ? "" : "hidden"}`} aria-label="Filters">
          <Field label="Subject" as="div"><Select aria-label="Subject" isClearable placeholder="Any" options={options} value={get("category")} onChange={(category) => update({ category })} /></Field>
          <Field label="Available on" as="div"><Select aria-label="Available on" isClearable placeholder="Any day" options={DAYS.map((label, i) => ({ value: String(i), label }))} value={get("day")} onChange={(day) => update({ day })} /></Field>
          <Field label="Lesson type" as="div"><Select aria-label="Lesson type" isClearable placeholder="Any" options={[{ value: "online", label: "Online" }, { value: "in-person", label: "In person" }]} value={get("mode")} onChange={(mode) => update({ mode })} /></Field>
          <Field label="Level" as="div"><Select aria-label="Level" isClearable placeholder="Any" options={Object.entries(LEVELS).map(([value, label]) => ({ value, label }))} value={get("level")} onChange={(level) => update({ level })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            {[["minPrice", "Min Rs"], ["maxPrice", "Max Rs"]].map(([name, label]) => (
              <Field key={name + get(name)} label={label}><Input type="number" min="0" step="100" defaultValue={get(name)} onBlur={(e) => e.target.value !== get(name) && update({ [name]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} /></Field>
            ))}
          </div>
          <Button variant="ghost" small onClick={() => setParams(get("q") ? { q: get("q") } : {})}>Clear filters</Button>
        </aside>

        <section aria-label="Results" aria-busy={loading}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-600" role="status">{data && !loading ? `${data.total} ${data.total === 1 ? "lesson" : "lessons"} found` : " "}</p>
            <div className="flex items-end gap-3">
              <Button variant="outline" small onClick={() => setShowMap(!showMap)}>{showMap ? "Hide map" : "Show map"}</Button>
              <div className="w-48"><Select aria-label="Sort by" isSearchable={false} options={SORTS} value={get("sort") || "relevance"} onChange={(sort) => update({ sort: sort === "relevance" ? "" : sort })} /></div>
            </div>
          </div>
          {corrections.length > 0 && <p className="mb-4 text-sm">Including results for <b>{corrections.map(([, word]) => word).join(", ")}</b>.</p>}
          {SEMANTIC_NOTES[data?.semantic] && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{SEMANTIC_NOTES[data.semantic]}</p>}
          {showMap && (
            <div className="mb-6">
              <Suspense fallback={<Spinner />}><PlaceMap markers={markers} onSelect={(id) => navigate(`/tutors/${id}`)} /></Suspense>
              <p className="mt-2 text-xs text-slate-500">The map shows in-person lessons on this page.</p>
            </div>
          )}
          {error && <Empty title="Search is not working right now">{error.message}</Empty>}
          {!data && loading && <Spinner />}
          {data && !error && (data.results.length ? (
            <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-50" : ""}`}>{data.results.map((l) => <ListingCard key={l.id} listing={l} />)}</div>
          ) : (
            <Empty title="No lessons match your search" action={<Button variant="outline" onClick={() => setParams({})}>See all lessons</Button>}>Try fewer filters or describe your goal in different words.</Empty>
          ))}
          {data?.pages > 1 && (
            <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
              <Button variant="outline" small disabled={data.page <= 1} onClick={() => update({ page: data.page - 1 })}>Previous</Button>
              Page {data.page} of {data.pages}
              <Button variant="outline" small disabled={data.page >= data.pages} onClick={() => update({ page: data.page + 1 })}>Next</Button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
