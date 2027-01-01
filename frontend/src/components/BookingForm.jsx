import { useEffect, useState } from "react";
import { isValidPhoneNumber } from "react-phone-number-input";
import { useNavigate } from "react-router-dom";
import { api } from "../config/api";
import { useAuth } from "../context/AuthContext";
import { useAction } from "../hooks/useAction";
import { formatTime, money } from "../utils/format";
import { Button, Field, Input, PhoneInput, Select, Textarea } from "./ui";

const pkToday = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);

export function BookingForm({ listing }) {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    date: pkToday(), duration: 60, start: "", mode: listing.mode === "both" ? "online" : listing.mode, phone: profile.phone || "", note: "",
  });
  const [slots, setSlots] = useState({ loading: true, list: [] });
  const [phoneError, setPhoneError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [run, busy] = useAction();
  const { date, duration } = form;

  useEffect(() => {
    if (!date) return undefined;
    let current = true;
    setSlots({ loading: true, list: [] });
    setForm((f) => ({ ...f, start: "" }));
    api.get(`/listings/${listing.id}/slots`, { params: { date, duration } })
      .then((d) => current && setSlots({ list: d.slots }))
      .catch((e) => current && setSlots({ list: [], error: e.message }));
    return () => { current = false; };
  }, [listing.id, date, duration, refresh]);

  const submit = async (e) => {
    e.preventDefault();
    if (!isValidPhoneNumber(form.phone)) return setPhoneError("Enter a valid phone number.");
    setPhoneError("");
    const ok = await run(async () => {
      const { date: _date, ...body } = form;
      const booking = await api.post("/bookings", { ...body, listingId: listing.id });
      navigate(`/app/bookings/${booking.id}`);
    }, "Request sent. The tutor will confirm soon.");
    if (!ok) setRefresh((n) => n + 1); // someone may have taken the slot
  };
  const price = Math.round((listing.pricePerHour * duration) / 60);
  return (
    <form onSubmit={submit} className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><Input type="date" required min={pkToday()} value={date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        <Field label="Length" as="div"><Select aria-label="Length" isSearchable={false} options={[30, 60, 90].map((v) => ({ value: v, label: `${v} min` }))} value={duration} onChange={(v) => setForm({ ...form, duration: v })} /></Field>
      </div>
      <fieldset>
        <legend className="text-sm font-bold">Free times <span className="font-normal text-slate-500">(Pakistan time)</span></legend>
        <div className="mt-2 flex max-h-44 flex-wrap gap-2 overflow-auto p-0.5" aria-live="polite">
          {slots.loading && <p className="text-sm text-slate-500">Checking times…</p>}
          {slots.error && <p className="text-sm text-rose-700">{slots.error}</p>}
          {!slots.loading && !slots.error && slots.list.length === 0 && <p className="text-sm text-slate-500">No free times on this day. Try another date.</p>}
          {slots.list.map((s) => (
            <button key={s} type="button" aria-pressed={form.start === s} onClick={() => setForm({ ...form, start: s })}
              className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${form.start === s ? "border-rose-600 bg-rose-600 text-white" : "border-slate-300 hover:border-rose-400"}`}>{formatTime(s)}</button>
          ))}
        </div>
      </fieldset>
      {listing.mode === "both" && <Field label="Lesson type" as="div"><Select aria-label="Lesson type" isSearchable={false} options={[{ value: "online", label: "Online" }, { value: "in-person", label: "In person" }]} value={form.mode} onChange={(mode) => setForm({ ...form, mode })} /></Field>}
      <Field label="Phone number" as="div" error={phoneError} hint="Shared only with this tutor."><PhoneInput aria-label="Phone number" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Field>
      <Field label="What do you need help with? (optional)"><Textarea rows={3} maxLength={500} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
      <Button type="submit" busy={busy} disabled={!form.start} className="w-full">{form.start ? `Request for ${money(price)}` : "Choose a time"}</Button>
      <p className="text-xs text-slate-500">You pay only after the tutor confirms. Card payments are charged in US dollars.</p>
    </form>
  );
}
