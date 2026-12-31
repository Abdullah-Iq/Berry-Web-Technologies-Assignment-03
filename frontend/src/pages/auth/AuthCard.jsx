import { useState } from "react";
import { Button, Input } from "../../components/ui";

export const AuthCard = ({ title, intro, children, wide }) => (
  <div className={`mx-auto px-4 py-12 ${wide ? "max-w-2xl" : "max-w-md"}`}>
    <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl sm:p-9">
      <h1 className="text-2xl font-black">{title}</h1>
      {intro && <p className="mt-2 text-sm leading-6 text-slate-500">{intro}</p>}
      <div className="mt-6">{children}</div>
    </div>
  </div>
);

export function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <Input type={visible ? "text" : "password"} required {...props} />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}
        className="absolute inset-y-0 right-3 mt-1.5 text-xs font-bold text-slate-500">{visible ? "Hide" : "Show"}</button>
    </span>
  );
}

export const GoogleButton = ({ onClick, busy }) => (
  <Button variant="outline" className="w-full" onClick={onClick} disabled={busy}>
    <span aria-hidden="true" className="font-black text-blue-600">G</span> Continue with Google
  </Button>
);
export const Divider = () => <p className="my-5 text-center text-xs text-slate-500">or use your email</p>;

export function RolePicker({ value, onChange }) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-1.5 text-sm font-bold">I want to</legend>
      {[["student", "Learn", "Find tutors and book lessons"], ["tutor", "Teach", "List lessons and get booked"]].map(([role, title, text]) => (
        <label key={role} className={`cursor-pointer rounded-xl border p-4 text-sm ${value === role ? "border-rose-500 bg-rose-50" : "border-slate-300"}`}>
          <input type="radio" name="role" value={role} checked={value === role} onChange={() => onChange(role)} className="mr-2 accent-rose-600" />
          <b>{title}</b><span className="mt-1 block text-slate-500">{text}</span>
        </label>
      ))}
    </fieldset>
  );
}
