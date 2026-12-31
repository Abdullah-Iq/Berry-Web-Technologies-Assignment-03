import { useEffect, useState } from "react";
import { isValidPhoneNumber } from "react-phone-number-input";
import { Navigate } from "react-router-dom";
import { Button, Field, Input, PhoneInput, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { homeFor } from "../../routes/guards";
import { AuthCard, RolePicker } from "./AuthCard";

/** First Google sign-in: the login exists, but Berry still needs a role and phone number. */
export function CompleteProfile() {
  const { user, profile, loading, completeProfile, logout } = useAuth();
  const [form, setForm] = useState({ displayName: "", phone: "", role: "student" });
  const [phoneError, setPhoneError] = useState("");
  const [run, busy] = useAction();
  useEffect(() => { if (user) setForm((f) => ({ ...f, displayName: user.displayName || "" })); }, [user]);
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/signin" replace />;
  if (profile) return <Navigate to={homeFor(profile.role)} replace />;
  const submit = (e) => {
    e.preventDefault();
    if (!isValidPhoneNumber(form.phone)) return setPhoneError("Enter a valid phone number.");
    run(() => completeProfile({ ...form, displayName: form.displayName.trim() }), "Welcome to Berry!");
  };
  return (
    <AuthCard title="One last step" intro="Tell us how you will use Berry.">
      <form className="space-y-4" onSubmit={submit}>
        <RolePicker value={form.role} onChange={(role) => setForm({ ...form, role })} />
        <Field label="Full name"><Input required minLength={2} maxLength={80} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></Field>
        <Field label="Phone number" as="div" error={phoneError}><PhoneInput aria-label="Phone number" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} /></Field>
        <Button type="submit" busy={busy} className="w-full">Finish</Button>
        <Button variant="ghost" className="w-full" onClick={logout}>Use a different account</Button>
      </form>
    </AuthCard>
  );
}
