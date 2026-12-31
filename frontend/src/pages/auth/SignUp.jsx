import { useState } from "react";
import { isValidPhoneNumber } from "react-phone-number-input";
import { Link } from "react-router-dom";
import { Button, Field, Input, PhoneInput } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { AuthCard, Divider, GoogleButton, PasswordInput, RolePicker } from "./AuthCard";

export const passwordProblem = (p) =>
  p.length < 8 ? "Use at least 8 characters." : !/[a-z]/i.test(p) || !/\d/.test(p) ? "Use at least one letter and one number." : null;

export function SignUp() {
  const { register, loginWithGoogle } = useAuth();
  const [form, setForm] = useState({ displayName: "", email: "", phone: "", password: "", confirm: "", role: "student" });
  const [errors, setErrors] = useState({});
  const [run, busy] = useAction();
  const set = (name) => (v) => setForm((f) => ({ ...f, [name]: v?.target ? v.target.value : v }));

  const submit = (e) => {
    e.preventDefault();
    const found = {
      displayName: form.displayName.trim().length < 2 && "Enter your full name.",
      phone: !isValidPhoneNumber(form.phone) && "Enter a valid phone number.",
      password: passwordProblem(form.password),
      confirm: form.password !== form.confirm && "The passwords do not match.",
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    run(() => register({ ...form, displayName: form.displayName.trim(), email: form.email.trim() }), "Account created. Check your email for a verification link.");
  };
  return (
    <AuthCard wide title="Create your account" intro="It is free. You can start learning or teaching today.">
      <GoogleButton busy={busy} onClick={() => run(loginWithGoogle)} />
      <Divider />
      <form className="space-y-4" onSubmit={submit}>
        <RolePicker value={form.role} onChange={set("role")} />
        <Field label="Full name" error={errors.displayName}><Input autoComplete="name" required maxLength={80} value={form.displayName} onChange={set("displayName")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email"><Input type="email" autoComplete="email" required value={form.email} onChange={set("email")} /></Field>
          <Field label="Phone number" as="div" error={errors.phone}><PhoneInput aria-label="Phone number" value={form.phone} onChange={set("phone")} /></Field>
          <Field label="Password" error={errors.password} hint="At least 8 characters, with a letter and a number."><PasswordInput autoComplete="new-password" value={form.password} onChange={set("password")} /></Field>
          <Field label="Confirm password" error={errors.confirm}><PasswordInput autoComplete="new-password" value={form.confirm} onChange={set("confirm")} /></Field>
        </div>
        <Button type="submit" busy={busy} className="w-full">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">Already have an account? <Link to="/signin" className="font-bold text-rose-700">Sign in</Link></p>
    </AuthCard>
  );
}
