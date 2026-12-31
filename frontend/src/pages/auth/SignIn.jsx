import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button, Field, Input } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { AuthCard, Divider, GoogleButton, PasswordInput } from "./AuthCard";

export function SignIn() {
  const { login, loginWithGoogle } = useAuth();
  const { state } = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [run, busy] = useAction();
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  // GuestOnly sends the person onward as soon as the login succeeds.
  return (
    <AuthCard title="Welcome back" intro={state?.from ? "Sign in to continue." : "Sign in to your Berry account."}>
      <GoogleButton busy={busy} onClick={() => run(loginWithGoogle)} />
      <Divider />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => login(form.email, form.password)); }}>
        <Field label="Email"><Input name="email" type="email" autoComplete="email" required value={form.email} onChange={set} /></Field>
        <Field label="Password"><PasswordInput name="password" autoComplete="current-password" value={form.password} onChange={set} /></Field>
        <Link to="/forgot-password" className="block text-sm font-semibold text-rose-700">Forgot your password?</Link>
        <Button type="submit" busy={busy} className="w-full">Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">New here? <Link to="/signup" className="font-bold text-rose-700">Create an account</Link></p>
    </AuthCard>
  );
}
