// Usage: npm run make-admin -- someone@example.com   (they must have signed up first)
import { auth, db } from "../src/config/firebase.js";

const email = process.argv[2];
if (!email) throw new Error("Give an email address: npm run make-admin -- someone@example.com");
const { uid } = await auth.getUserByEmail(email);
await db.doc(`users/${uid}`).update({ role: "admin" });
await db.doc(`profiles/${uid}`).update({ role: "admin" });
console.log(`${email} is now an admin.`);
