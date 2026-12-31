import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";

let client;
const queryCache = new Map();

export const isConfigured = () => Boolean(env.gemini.apiKey);

/** taskType: RETRIEVAL_DOCUMENT when saving a listing, RETRIEVAL_QUERY when searching. */
export async function embed(text, taskType) {
  client ??= new GoogleGenAI({ apiKey: env.gemini.apiKey });
  const response = await client.models.embedContent({
    model: env.gemini.model,
    contents: text,
    config: { taskType, outputDimensionality: env.gemini.dimensions },
  });
  return response.embeddings[0].values;
}

/** Repeated searches reuse the vector, which saves quota and time. */
export async function embedQuery(text) {
  const key = text.toLowerCase();
  if (queryCache.has(key)) return queryCache.get(key);
  const vector = await embed(text, "RETRIEVAL_QUERY");
  if (queryCache.size >= 200) queryCache.delete(queryCache.keys().next().value);
  queryCache.set(key, vector);
  return vector;
}
