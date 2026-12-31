import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { useState } from "react";
import { isValidPhoneNumber } from "react-phone-number-input";
import { ImagePicker } from "../../components/ImagePicker";
import { Button, Field, Input, Modal, PageHeader, PhoneInput, Select, Textarea } from "../../components/ui";
import { api } from "../../config/api";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { PasswordInput } from "../auth/AuthCard";
import { passwordProblem } from "../auth/SignUp";

const INTERESTS = ["Reading", "Coding", "Cricket", "Football", "Music", "Art", "Science", "Travel", "Photography", "Gaming"].map((v) => ({ value: v, label: v }));

export function Settings() {
  const { user, profile, role, hasPassword, reauthenticate, changePassword, deleteAccount } = useAuth();
  const [form, setForm] = useState(() => ({ displayName: profile.displayName, phone: profile.phone, city: profile.city, bio: profile.bio, interests: profile.interests || [], photoURL: profile.photoURL }));
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [errors, setErrors] = useState({});
  const [deleting, setDeleting] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [run, busy] = useAction();
  const set = (name) => (v) => setForm((f) => ({ ...f, [name]: v?.target ? v.target.value : v }));

  const save = async (fields) => {
    const batch = writeBatch(db);
    const { displayName, photoURL, bio, city } = fields;
    batch.update(doc(db, "users", profile.uid), { ...fields, updatedAt: serverTimestamp() });
    batch.update(doc(db, "profiles", profile.uid), { displayName, photoURL, bio, city });
    await batch.commit();
    if (displayName !== profile.displayName || photoURL !== profile.photoURL) await api.post("/me/sync");
  };
  const submit = (e) => {
    e.preventDefault();
    const phone = isValidPhoneNumber(form.phone || "") ? "" : "Enter a valid phone number.";
    setErrors({ phone });
    if (!phone) run(() => save({ ...form, displayName: form.displayName.trim() }), "Profile saved.");
  };
  const submitPassword = async (e) => {
    e.preventDefault();
    const next = passwordProblem(passwords.next);
    setErrors({ next });
    if (next) return;
    const ok = await run(async () => { await reauthenticate(passwords.current); await changePassword(passwords.next); }, "Password changed.");
    if (ok) setPasswords({ current: "", next: "" });
  };
  const remove = (e) => {
    e.preventDefault();
    run(async () => { await reauthenticate(hasPassword ? confirmPassword : undefined); await deleteAccount(); }, "Your account has been deleted.");
  };
  return (
    <>
      <PageHeader title="Profile & settings">{user.email}</PageHeader>
      <form onSubmit={submit} className="card space-y-5">
        <Field label="Profile photo" as="div"><div className="mt-2"><ImagePicker purpose="avatar" url={form.photoURL} label="Change photo" onUploaded={async ({ url }) => {
          await save({ displayName: profile.displayName, phone: profile.phone, city: profile.city, bio: profile.bio, interests: profile.interests || [], photoURL: url });
          set("photoURL")(url);
        }} /></div></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><Input required minLength={2} maxLength={80} value={form.displayName} onChange={set("displayName")} /></Field>
          <Field label="Phone number" as="div" error={errors.phone}><PhoneInput aria-label="Phone number" value={form.phone} onChange={set("phone")} /></Field>
          <Field label="City"><Input maxLength={80} value={form.city} onChange={set("city")} /></Field>
          <Field label="Interests" as="div"><Select isMulti creatable aria-label="Interests" options={INTERESTS} value={form.interests} onChange={set("interests")} /></Field>
        </div>
        <Field label="About you"><Textarea maxLength={600} value={form.bio} onChange={set("bio")} /></Field>
        <Button type="submit" busy={busy}>Save profile</Button>
      </form>

      {hasPassword && (
        <form onSubmit={submitPassword} className="card mt-6 space-y-4">
          <h2 className="text-lg font-black">Change password</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Current password"><PasswordInput autoComplete="current-password" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} /></Field>
            <Field label="New password" error={errors.next}><PasswordInput autoComplete="new-password" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} /></Field>
          </div>
          <Button type="submit" busy={busy} variant="outline">Change password</Button>
        </form>
      )}
      {role !== "admin" && (
        <section className="card mt-6">
          <h2 className="text-lg font-black">Delete account</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">This removes your profile, listings, articles and tasks, and cancels upcoming lessons. Your name is removed from past lessons and chats. It cannot be undone.</p>
          <Button variant="danger" className="mt-4" onClick={() => setDeleting(true)}>Delete my account</Button>
        </section>
      )}
      {deleting && (
        <Modal title="Delete your account?" onClose={() => setDeleting(false)}>
          <form onSubmit={remove} className="space-y-4">
            {hasPassword ? <Field label="Enter your password to confirm"><PasswordInput autoComplete="current-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></Field>
              : <p className="text-sm">Google will ask you to confirm that it is you.</p>}
            <Button type="submit" variant="danger" busy={busy}>Delete permanently</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
