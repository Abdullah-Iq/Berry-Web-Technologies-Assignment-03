import { env } from "../config/env.js";

const queryCache = new Map();

export const isConfigured = () => Boolean(env.embeddings.apiKey);

/**
 * Turns text into a vector with Jina AI. task is "retrieval.passage" when saving a listing and
 * "retrieval.query" when searching: the model is trained to match short questions to longer texts.
 */
export async function embed(text, task) {
  const { apiKey, model, dimensions } = env.embeddings;
  const response = await fetch("https://api.jina.ai/v1/embeddings", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, task, dimensions, input: [text] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Jina answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return (await response.json()).data[0].embedding;
}

/** Repeated searches reuse the vector, which saves quota and time. */
export async function embedQuery(text) {
  const key = text.toLowerCase();
  if (queryCache.has(key)) return queryCache.get(key);
  const vector = await embed(text, "retrieval.query");
  if (queryCache.size >= 200) queryCache.delete(queryCache.keys().next().value);
  queryCache.set(key, vector);
  return vector;
}
