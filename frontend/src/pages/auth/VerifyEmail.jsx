import { Navigate } from "react-router-dom";
import { Button, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useAction } from "../../hooks/useAction";
import { homeFor } from "../../routes/guards";
import { AuthCard } from "./AuthCard";

export function VerifyEmail() {
  const { user, role, emailVerified, loading, refreshVerification, resendVerification, logout } = useAuth();
  const [run, busy] = useAction();
  const toast = useToast();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/signin" replace />;
  if (emailVerified) return <Navigate to={homeFor(role)} replace />;
  const check = async () => {
    if (!(await refreshVerification())) toast("Not verified yet. Open the link in the email, then try again.", "error");
  };
  return (
    <AuthCard title="Verify your email">
      <p className="text-sm leading-6">We sent a link to <b>{user.email}</b>. Open it, then come back here. Check your spam folder if you cannot see it.</p>
      <div className="mt-6 grid gap-3">
        <Button busy={busy} onClick={() => run(check)}>I have verified my email</Button>
        <Button variant="outline" disabled={busy} onClick={() => run(resendVerification, "A new link has been sent.")}>Send the link again</Button>
        <Button variant="ghost" onClick={logout}>Use a different account</Button>
      </div>
    </AuthCard>
  );
}
