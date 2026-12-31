import { auth, db } from "../config/firebase.js";
import { HttpError, forbidden } from "../utils/httpError.js";

/** Verifies the Firebase ID token with the Admin SDK and attaches req.user. */
export async function authenticate(req, _res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) throw new HttpError(401, "Sign in to continue.");
  let decoded;
  try {
    decoded = await auth.verifyIdToken(token);
  } catch {
    throw new HttpError(401, "Your session is invalid or has expired. Please sign in again.");
  }
  const snap = await db.doc(`users/${decoded.uid}`).get();
  // The role is read from Firestore, never from anything the browser sends.
  const profile = snap.data();
  if (profile?.status === "suspended") throw forbidden("This account has been suspended.");
  req.user = {
    uid: decoded.uid,
    email: decoded.email,
    emailVerified: decoded.email_verified === true,
    authTime: decoded.auth_time,
    role: profile?.role,
    name: profile?.displayName || decoded.name || "Berry user",
    phone: profile?.phone || "",
    photoURL: profile?.photoURL || "",
  };
  next();
}

export function requireVerified(req, _res, next) {
  if (!req.user.emailVerified) throw forbidden("Verify your email address first.");
  next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) throw forbidden();
  next();
};
