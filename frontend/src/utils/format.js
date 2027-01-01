export const toDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
const pk = (options) => new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", ...options });
const dateTime = pk({ dateStyle: "medium", timeStyle: "short" });
const date = pk({ dateStyle: "medium" });
const time = pk({ timeStyle: "short" });
const using = (f) => (v) => { const d = toDate(v); return d ? f.format(d) : ""; };
export const formatDateTime = using(dateTime);
export const formatDate = using(date);
export const formatTime = using(time);
export const usd = (cents) => `US$${(cents / 100).toFixed(2)}`;
export const money = (n) => (n === 0 ? "Free" : `Rs ${Number(n).toLocaleString("en-PK")}`);
export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MODES = { online: "Online", "in-person": "In person", both: "Online or in person" };
export const LEVELS = { school: "School", college: "College", university: "University", professional: "Professional" };

const AUTH_ERRORS = {
  "auth/email-already-in-use": "An account with this email already exists. Try signing in.",
  "auth/invalid-credential": "The email or password is not correct.",
  "auth/wrong-password": "The password is not correct.",
  "auth/user-not-found": "The email or password is not correct.",
  "auth/user-disabled": "This account has been suspended.",
  "auth/weak-password": "Use at least 8 characters for your password.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/popup-closed-by-user": "The Google window was closed before finishing.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/network-request-failed": "No connection. Check your internet and try again.",
  "auth/unauthorized-domain": "This website address is not on Firebase's list of authorized domains.",
  "auth/requires-recent-login": "Please sign in again first.",
  "permission-denied": "You do not have permission to do that.",
};
export const errorText = (e) => AUTH_ERRORS[e.code] || e.message || "Something went wrong.";
