import axios from "axios";
import { auth } from "./firebase";

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api" });

// Every request carries the Firebase ID token, which the server verifies.
api.interceptors.request.use(async (config) => {
  const token = await auth.currentUser?.getIdToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use((res) => res.data, (error) => {
  const message = error.response?.data?.error?.message
    || (error.code === "ERR_NETWORK" ? "Berry's server cannot be reached. Check your connection and try again." : error.message);
  return Promise.reject(Object.assign(new Error(message), { status: error.response?.status }));
});

export const MAX_FILE_MB = 4;
const IMAGES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/** Checked here for a quick answer, and again on the server where it cannot be bypassed. */
export function checkFile(file, allowPdf = false) {
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `Files must be ${MAX_FILE_MB} MB or smaller.`;
  if (!IMAGES.includes(file.type) && !(allowPdf && file.type === "application/pdf")) {
    return allowPdf ? "Choose a JPG, PNG, WebP, GIF or PDF file." : "Choose a JPG, PNG, WebP or GIF image.";
  }
  return null;
}
export async function uploadFile(file, purpose, conversationId) {
  const problem = checkFile(file, purpose === "chat");
  if (problem) throw new Error(problem);
  const form = new FormData();
  form.append("purpose", purpose);
  if (conversationId) form.append("conversationId", conversationId);
  form.append("file", file);
  return api.post("/uploads", form);
}
