import { readFileSync } from "node:fs";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { env } from "./env.js";

/** Explains a wrong setting by name. The message never contains the value. */
export class SetupError extends Error {}

function parseAccount(text, source) {
  let account;
  try {
    account = JSON.parse(text);
  } catch {
    throw new SetupError(`${source} is not valid JSON. Paste the whole service-account file, from { to }, on one line.`);
  }
  if (!account?.private_key || !account.client_email) throw new SetupError(`${source} is not a Firebase service-account file.`);
  return account;
}
function readAccountFile(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    throw new SetupError("The file in FIREBASE_SERVICE_ACCOUNT_PATH was not found. On a hosting service, set FIREBASE_SERVICE_ACCOUNT_JSON instead.");
  }
}

function options() {
  const { projectId, serviceAccountJson, serviceAccountPath } = env.firebase;
  // The local emulators accept any caller, so they need only a project id.
  if (process.env.FIRESTORE_EMULATOR_HOST) return { projectId: projectId || "demo-berry" };
  if (serviceAccountJson) return { credential: cert(parseAccount(serviceAccountJson, "FIREBASE_SERVICE_ACCOUNT_JSON")) };
  if (serviceAccountPath) return { credential: cert(parseAccount(readAccountFile(serviceAccountPath), "The file in FIREBASE_SERVICE_ACCOUNT_PATH")) };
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
