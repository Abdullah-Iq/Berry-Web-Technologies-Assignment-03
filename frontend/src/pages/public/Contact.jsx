import { useState } from "react";
import { isValidPhoneNumber } from "react-phone-number-input";
import { Button, Field, Input, PhoneInput, Textarea } from "../../components/ui";
import { api } from "../../config/api";
import { useAction } from "../../hooks/useAction";

const blank = { name: "", email: "", phone: "", subject: "", message: "" };
export function Contact() {
  const [form, setForm] = useState(blank);
  const [phoneError, setPhoneError] = useState("");
  const [run, busy] = useAction();
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const bad = form.phone && !isValidPhoneNumber(form.phone);
    setPhoneError(bad ? "Enter a valid phone number or leave this empty." : "");
    if (!bad && (await run(() => api.post("/contact", form), "Thanks! Your message has been sent."))) setForm(blank);
  };
  return (
    <div className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="text-4xl font-black">Contact us</h1>
      <p className="mt-3 text-slate-600">Ask a question or tell us about a problem. An admin reads every message.</p>
      <form onSubmit={submit} className="card mt-8 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input name="name" required minLength={2} maxLength={80} autoComplete="name" value={form.name} onChange={set} /></Field>
          <Field label="Email"><Input name="email" type="email" required autoComplete="email" value={form.email} onChange={set} /></Field>
        </div>
        <Field label="Phone number (optional)" as="div" error={phoneError}><PhoneInput aria-label="Phone number" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Field>
        <Field label="Subject"><Input name="subject" required minLength={3} maxLength={120} value={form.subject} onChange={set} /></Field>
        <Field label="Message"><Textarea name="message" required minLength={10} maxLength={3000} rows={6} value={form.message} onChange={set} /></Field>
        <Button type="submit" busy={busy}>Send message</Button>
      </form>
    </div>
  );
}
