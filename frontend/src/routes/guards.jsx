import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export const homeFor = (role) => (role === "admin" ? "/admin" : "/app");

/** Signed in, with a profile, a verified email and (optionally) one of the given roles. */
export function Protected({ roles }) {
  const { user, profile, emailVerified, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/signin" state={{ from: location.pathname + location.search }} replace />;
  if (!profile) return <Navigate to="/complete-profile" replace />;
  if (!emailVerified) return <Navigate to="/verify-email" replace />;
  if (roles && !roles.includes(profile.role)) return <Navigate to={homeFor(profile.role)} replace />;
  return <Outlet />;
}

/** Sign-in and sign-up pages are only for people who are signed out. */
export function GuestOnly() {
  const { user, profile, loading } = useAuth();
  const { state } = useLocation();
  if (loading) return <Spinner />;
  if (user) return <Navigate to={state?.from || homeFor(profile?.role)} replace />;
  return <Outlet />;
}
