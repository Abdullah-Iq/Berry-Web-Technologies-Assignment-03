import { doc, getDoc } from "firebase/firestore";
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ImagePicker } from "../../components/ImagePicker";
import { Button, Empty, Field, Input, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../config/api";
import { db } from "../../config/firebase";
import { useToast } from "../../context/ToastContext";
import { useAction } from "../../hooks/useAction";
import { useCategories } from "../../hooks/useCategories";
import { DAYS, LEVELS, MODES } from "../../utils/format";

const RichEditor = lazy(() => import("../../components/RichEditor").then((m) => ({ default: m.RichEditor })));
const PlaceMap = lazy(() => import("../../components/maps/PlaceMap"));
const toOptions = (all) => all.map((v) => ({ value: v, label: v }));
const SUBJECTS = toOptions(["Algebra", "Biology", "Calculus", "Chemistry", "C++", "English", "IELTS", "Java", "JavaScript", "Physics", "Python", "React", "SQL", "Statistics"]);
const LANGUAGES = toOptions(["English", "Urdu", "Punjabi", "Pashto", "Sindhi", "Arabic"]);
const TIMES = toOptions(Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`));
const DAY_OPTIONS = DAYS.map((label, value) => ({ value, label }));
const KEYS = ["title", "descriptionHtml", "categoryId", "subjects", "languages", "level", "mode", "pricePerHour", "city", "address", "location", "availability", "imageFileId"];
const blank = {
  title: "", descriptionHtml: "", categoryId: "", subjects: [], languages: ["English", "Urdu"], level: "school", mode: "online", pricePerHour: 1500,
  city: "", address: "", location: null, availability: [{ day: 1, from: "16:00", to: "20:00" }], imageFileId: null,
};

export function ListingEditor() {
  const { id } = useParams();
  const isNew = id === "new";
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(isNew ? blank : null);
  const [imageURL, setImageURL] = useState("");
  const [missing, setMissing] = useState(false);
  const [run, busy] = useAction();
  const { options } = useCategories();
  const set = (name) => (v) => setForm((f) => ({ ...f, [name]: v?.target ? v.target.value : v }));

  useEffect(() => {
    if (isNew) return;
    getDoc(doc(db, "listings", id)).then((snap) => {
      if (!snap.exists()) return setMissing(true);
      setForm(Object.fromEntries(KEYS.map((k) => [k, snap.get(k) ?? blank[k]])));
      setImageURL(snap.get("imageURL"));
    }, () => setMissing(true));
  }, [id, isNew]);

  if (missing) return <Empty title="Listing not found" />;
  if (!form) return <Spinner />;
  const setWindow = (i, name) => (v) => setForm((f) => ({ ...f, availability: f.availability.map((w, j) => (j === i ? { ...w, [name]: v } : w)) }));
  const inPerson = form.mode !== "online";
  const findAddress = () => run(async () => {
    const found = await api.get("/geo/geocode", { params: { address: `${form.address} ${form.city}`.trim() } });
    setForm((f) => ({ ...f, address: found.address.slice(0, 200), location: found.location }));
  });
  const submit = (e) => {
    e.preventDefault();
    if (!form.categoryId) return toast("Choose a category.", "error");
    if (!form.subjects.length) return toast("Choose at least one topic.", "error");
    const body = { ...form, pricePerHour: Number(form.pricePerHour), ...(inPerson ? {} : { city: "", address: "", location: null }) };
    run(async () => {
      await (isNew ? api.post("/listings", body) : api.put(`/listings/${id}`, body));
      navigate("/app/listings");
    }, "Listing saved.");
  };
  return (
    <>
      <PageHeader title={isNew ? "Add a listing" : "Edit listing"} />
      <form onSubmit={submit} className="card space-y-6">
        <Field label="Title"><Input required minLength={5} maxLength={100} placeholder="Calculus for first-year engineering" value={form.title} onChange={set("title")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" as="div"><Select aria-label="Category" options={options} value={form.categoryId} onChange={set("categoryId")} /></Field>
          <Field label="Topics" as="div" hint="Choose or type your own."><Select isMulti creatable aria-label="Topics" options={SUBJECTS} value={form.subjects} onChange={set("subjects")} /></Field>
          <Field label="Level" as="div"><Select aria-label="Level" options={Object.entries(LEVELS).map(([value, label]) => ({ value, label }))} value={form.level} onChange={set("level")} /></Field>
          <Field label="Languages" as="div"><Select isMulti creatable aria-label="Languages" options={LANGUAGES} value={form.languages} onChange={set("languages")} /></Field>
          <Field label="Price per hour (Rs)"><Input type="number" required min="0" max="100000" step="50" value={form.pricePerHour} onChange={set("pricePerHour")} /></Field>
          <Field label="Lesson type" as="div"><Select aria-label="Lesson type" options={Object.entries(MODES).map(([value, label]) => ({ value, label }))} value={form.mode} onChange={set("mode")} /></Field>
        </div>
        <Field label="Description" as="div"><Suspense fallback={<Spinner />}><RichEditor initialValue={form.descriptionHtml} onChange={set("descriptionHtml")} /></Suspense></Field>
        <Field label="Cover image (optional)" as="div"><div className="mt-2"><ImagePicker purpose="listing" url={imageURL} onUploaded={(f) => { set("imageFileId")(f.id); setImageURL(f.url); }} /></div></Field>
        <fieldset>
          <legend className="text-sm font-bold">Weekly hours (Pakistan time)</legend>
          {form.availability.map((w, i) => (
            <div key={i} className="mt-2 grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Select aria-label="Day" options={DAY_OPTIONS} value={w.day} onChange={setWindow(i, "day")} />
              <Select aria-label="From" options={TIMES} value={w.from} onChange={setWindow(i, "from")} />
              <Select aria-label="To" options={TIMES} value={w.to} onChange={setWindow(i, "to")} />
              <Button variant="ghost" disabled={form.availability.length === 1} onClick={() => set("availability")(form.availability.filter((_, j) => j !== i))}>Remove</Button>
            </div>
          ))}
          <Button variant="outline" small className="mt-3" onClick={() => set("availability")([...form.availability, { day: 1, from: "16:00", to: "20:00" }])}>Add hours</Button>
        </fieldset>
        {inPerson && (
          <fieldset className="space-y-4"><legend className="text-sm font-bold">Where you teach</legend>
            <div className="grid items-end gap-4 sm:grid-cols-[1fr_2fr_auto]">
              <Field label="City"><Input required maxLength={80} value={form.city} onChange={set("city")} /></Field>
              <Field label="Address or area"><Input maxLength={200} value={form.address} onChange={set("address")} /></Field>
              <Button variant="outline" disabled={busy} onClick={findAddress}>Find on map</Button>
            </div>
            <p className="text-xs text-slate-500">Everyone can see this point, so choose a nearby landmark instead of your home. Click the map to set it.</p>
            <Suspense fallback={<Spinner />}><PlaceMap markers={form.location ? [{ id: "here", title: "Lesson location", ...form.location }] : []} onPick={set("location")} /></Suspense>
          </fieldset>
        )}
        <div className="flex gap-3"><Button type="submit" busy={busy}>Save listing</Button><Button variant="ghost" onClick={() => navigate("/app/listings")}>Cancel</Button></div>
      </form>
    </>
  );
}
