import { db } from "../config/firebase.js";
import { env } from "../config/env.js";
import { docToJson } from "../utils/serialize.js";
import { embedQuery, isConfigured } from "./embeddingService.js";
import { applyFilters, buildIndex, cosineSimilarity, fuse, fuzzySearch, keywordSearch, sortListings } from "./ranking.js";

const CACHE_MS = 30_000;
let cache = { at: 0, listings: [] };
export const clearSearchCache = () => { cache = { at: 0, listings: [] }; };

async function activeListings() {
  if (Date.now() - cache.at < CACHE_MS) return cache.listings;
  const snap = await db.collection("listings").where("visible", "==", true).limit(1000).get();
  cache = { at: Date.now(), listings: snap.docs.map(docToJson) };
  return cache.listings;
}

/** Stage 3: nearest vectors. Uses Firestore KNN, or compares in memory if the index is missing. */
async function semanticSearch(query, allowedIds) {
  if (!isConfigured()) return { results: [], status: "not-configured" };
  try {
    const vector = await embedQuery(query);
    const collection = db.collection("listingEmbeddings");
    let hits, status;
    try {
      const snap = await collection
        .findNearest({ vectorField: "embedding", queryVector: vector, limit: 100, distanceMeasure: "COSINE", distanceResultField: "distance" })
        .get();
      hits = snap.docs.map((d) => ({ id: d.id, score: 1 - d.get("distance") }));
      status = "firestore-knn";
    } catch (error) {
      console.warn("Firestore vector index unavailable, comparing in memory:", error.message);
      const snap = await collection.limit(1000).get();
      hits = snap.docs.map((d) => ({ id: d.id, score: cosineSimilarity(vector, d.get("embedding").toArray()) }));
      status = "in-memory";
    }
    const results = hits
      .filter((h) => allowedIds.has(h.id) && h.score >= env.embeddings.minSimilarity)
      .sort((a, b) => b.score - a.score);
    return { results, status };
  } catch (error) {
    // Search must still answer when the embedding provider is down or out of quota.
    console.error("Semantic search failed:", error.message);
    return { results: [], status: "failed" };
  }
}

export async function searchListings(params) {
  const { q, strategy, sort, page, pageSize } = params;
  const filtered = applyFilters(await activeListings(), params);
  let ordered, corrections = {}, semantic = "not-used";

  if (!q) {
    ordered = sortListings(filtered, sort === "relevance" ? "newest" : sort);
  } else {
    const index = buildIndex(filtered);
    const uses = (stage) => strategy === "hybrid" || strategy === stage;
    const stages = {};
    if (uses("keyword")) stages.keyword = keywordSearch(index, q);
    if (uses("fuzzy")) {
      const fuzzy = fuzzySearch(index, q);
      stages.fuzzy = fuzzy.results;
      corrections = fuzzy.corrections;
    }
    if (uses("semantic")) {
      const result = await semanticSearch(q, new Set(filtered.map((l) => l.id)));
      stages.semantic = result.results;
      semantic = result.status;
    }
    const byId = new Map(filtered.map((l) => [l.id, l]));
    ordered = sortListings(fuse(stages).map(({ id, ...match }) => ({ ...byId.get(id), match })), sort);
  }

  return {
    query: q, strategy, semantic, corrections,
    total: ordered.length, page, pages: Math.ceil(ordered.length / pageSize),
    results: ordered.slice((page - 1) * pageSize, page * pageSize),
  };
}
