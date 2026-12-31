import { readFileSync } from "node:fs";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { env } from "./env.js";

function options() {
  const { projectId, serviceAccountJson, serviceAccountPath } = env.firebase;
  // The local emulators accept any caller, so they need only a project id.
  if (process.env.FIRESTORE_EMULATOR_HOST) return { projectId: projectId || "demo-berry" };
  if (serviceAccountJson) return { credential: cert(JSON.parse(serviceAccountJson)) };
  if (serviceAccountPath) return { credential: cert(JSON.parse(readFileSync(serviceAccountPath, "utf8"))) };
  return { credential: applicationDefault(), projectId };
}

const app = getApps()[0] || initializeApp(options());
export const auth = getAuth(app);
export const db = getFirestore(app);
try {
  db.settings({ ignoreUndefinedProperties: true });
} catch {
  // settings() may only run once per process (matters for warm serverless starts)
}
