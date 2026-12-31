// Firestore Timestamps -> ISO strings, so every API response is plain JSON.
export function serialize(value) {
  if (value && typeof value.toDate === "function") return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, serialize(v)]));
  }
  return value;
}
export const docToJson = (snap) => ({ id: snap.id, ...serialize(snap.data()) });
