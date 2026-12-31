import {
  createUserWithEmailAndPassword, EmailAuthProvider, onAuthStateChanged, reauthenticateWithCredential, reauthenticateWithPopup,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updatePassword, updateProfile,
} from "firebase/auth";
import { doc, onSnapshot, serverTimestamp, writeBatch } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../config/api";
import { auth, db, googleProvider } from "../config/firebase";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

/** Writes the private users/{uid} and public profiles/{uid} documents together. No password is ever stored. */
async function saveNewProfile(user, { displayName, phone, role }) {
  const batch = writeBatch(db);
  const photoURL = user.photoURL || "";
  batch.set(doc(db, "users", user.uid), {
    displayName, email: user.email, phone, photoURL, city: "", bio: "", interests: [], role, status: "active", createdAt: serverTimestamp(),
  });
  batch.set(doc(db, "profiles", user.uid), { displayName, photoURL, role, bio: "", city: "" });
  await batch.commit();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  // While true, route guards wait: the login exists but its profile is still being written.
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (next) => {
      stopProfile();
      setUser(next);
      setProfile(null);
      setEmailVerified(Boolean(next?.emailVerified));
      if (!next) return setLoading(false);
      setLoading(true);
      stopProfile = onSnapshot(
        doc(db, "users", next.uid),
        (snap) => {
          setProfile(snap.exists() ? { ...snap.data(), uid: next.uid } : null);
          setLoading(false);
        },
        (error) => {
          console.error("Could not load the profile:", error);
          setLoading(false);
        },
      );
    });
    return () => { stopProfile(); stopAuth(); };
  }, []);

  const value = useMemo(() => ({
    user, profile, emailVerified,
    loading: loading || registering,
    role: profile?.role,
    hasPassword: Boolean(user?.providerData.some((p) => p.providerId === "password")),

    // 1. the form is already filled in, 2. create the login, 3. save the profile under its uid.
    async register(form) {
      setRegistering(true);
      try {
        const { user: created } = await createUserWithEmailAndPassword(auth, form.email, form.password);
        await updateProfile(created, { displayName: form.displayName });
        await saveNewProfile(created, form);
        await sendEmailVerification(created);
      } finally {
        setRegistering(false);
      }
    },
    completeProfile: (form) => saveNewProfile(auth.currentUser, form),
    login: (email, password) => signInWithEmailAndPassword(auth, email, password),
    loginWithGoogle: () => signInWithPopup(auth, googleProvider),
    logout: () => signOut(auth),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
    resendVerification: () => sendEmailVerification(auth.currentUser),
    async refreshVerification() {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true); // the new token tells the server and rules
      setEmailVerified(auth.currentUser.emailVerified);
      return auth.currentUser.emailVerified;
    },
    async reauthenticate(password) {
      const current = auth.currentUser;
      if (password === undefined) await reauthenticateWithPopup(current, googleProvider);
      else await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, password));
      await current.getIdToken(true);
    },
    changePassword: (next) => updatePassword(auth.currentUser, next),
    async deleteAccount() {
      await api.delete("/me");
      await signOut(auth);
    },
  }), [user, profile, emailVerified, loading, registering]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
