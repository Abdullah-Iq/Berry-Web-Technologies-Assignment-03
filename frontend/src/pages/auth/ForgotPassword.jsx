import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Field, Input } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useAction } from "../../hooks/useAction";
import { AuthCard } from "./AuthCard";

export function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [run, busy] = useAction();
  const submit = async (e) => {
    e.preventDefault();
    const work = async () => {
      try {
        await resetPassword(email);
      } catch (error) {
        // Do not reveal whether an address has an account.
        if (error.code !== "auth/user-not-found") throw error;
      }
    };
    if (await run(work)) setSent(true);
  };
  return (
    <AuthCard title="Reset your password" intro={sent ? undefined : "We will email you a link to choose a new one."}>
      {sent ? (
        <p role="status" className="text-sm leading-6">If <b>{email}</b> has a Berry account, a reset link is on its way. Check your spam folder too.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button type="submit" busy={busy} className="w-full">Send reset link</Button>
        </form>
      )}
      <Link to="/signin" className="mt-6 block text-center text-sm font-bold text-rose-700">Back to sign in</Link>
    </AuthCard>
  );
}
