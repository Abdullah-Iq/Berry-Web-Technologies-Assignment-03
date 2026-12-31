// Pure search functions with no database access, so each stage can be tested
// and demonstrated separately. See docs/REPORT for the explanation.
import Fuse from "fuse.js";

const STOP_WORDS = new Set(
  "a an and are at be best can find for from good help i in is it learn learning lesson lessons me my need of on or teach teacher that the to tutor want with who".split(" "),
);
const FIELD_WEIGHTS = { title: 4, subjects: 4, categoryName: 3, tutorName: 3, city: 2, descriptionText: 1 };
export const RRF_K = 60;
// Meaning counts slightly more, so one common word in a description cannot beat the best semantic match.
export const STAGE_WEIGHTS = { keyword: 1, fuzzy: 0.6, semantic: 1.2 };

export function tokenize(text) {
  return (String(text || "").toLowerCase().normalize("NFKD").match(/[\p{L}\p{N}+#]+/gu) || []);
}
export function queryTerms(query) {
  const all = [...new Set(tokenize(query))];
  const useful = all.filter((t) => !STOP_WORDS.has(t));
  return useful.length ? useful : all;
}

/** Map of listing id -> Map of word -> highest field weight it appears in. */
export function buildIndex(listings) {
  const docs = new Map();
  const vocabulary = new Map();
  for (const listing of listings) {
    const words = new Map();
    for (const [field, weight] of Object.entries(FIELD_WEIGHTS)) {
      const value = Array.isArray(listing[field]) ? listing[field].join(" ") : listing[field];
      for (const word of tokenize(value)) words.set(word, Math.max(words.get(word) || 0, weight));
    }
    docs.set(listing.id, words);
    for (const word of words.keys()) vocabulary.set(word, (vocabulary.get(word) || 0) + 1);
  }
  const fuse = new Fuse([...vocabulary.keys()].filter((w) => w.length > 2 && !STOP_WORDS.has(w)), {
    includeScore: true,
    threshold: 0.4,
    distance: 20,
  });
  return { docs, vocabulary, fuse };
}

// Rare words say more about a listing than common ones.
const idf = (index, word) => Math.log(1 + index.docs.size / (1 + (index.vocabulary.get(word) || 0)));

const ranked = (scores) =>
  [...scores].filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id, score]) => ({ id, score }));

/** Stage 1: whole words that match exactly. */
export function keywordSearch(index, query) {
  const terms = queryTerms(query);
  const scores = new Map();
  for (const [id, words] of index.docs) {
    scores.set(id, terms.reduce((sum, t) => sum + (words.get(t) || 0) * idf(index, t), 0));
  }
  return ranked(scores);
}

/** Stage 2: Fuse.js finds real words close to what was typed (typos and partial words). */
export function fuzzySearch(index, query) {
  const scores = new Map();
  const corrections = {};
  for (const term of queryTerms(query)) {
    if (term.length < 3) continue;
    const similar = index.fuse
      .search(term, { limit: 8 })
      .filter(({ item }) => item.startsWith(term) || Math.abs(item.length - term.length) <= 2)
      .map(({ item, score }) => ({ word: item, similarity: 1 - score }));
    // "interview" -> "interviews" is a partial match, not a spelling mistake worth mentioning.
    if (similar.length && !index.vocabulary.has(term) && !similar[0].word.startsWith(term)) corrections[term] = similar[0].word;
    for (const [id, words] of index.docs) {
      const best = Math.max(0, ...similar.map((s) => (words.get(s.word) || 0) * s.similarity * idf(index, s.word)));
      if (best) scores.set(id, (scores.get(id) || 0) + best);
    }
  }
  return { results: ranked(scores), corrections };
}

export function cosineSimilarity(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Final stage: weighted Reciprocal Rank Fusion. The three stages score on different
 * scales, so we combine positions, not raw scores: sum of weight / (60 + rank).
 */
export function fuse(stages) {
  const combined = new Map();
  let best = 0;
  for (const [stage, results] of Object.entries(stages)) {
    const weight = STAGE_WEIGHTS[stage];
    if (results.length) best += weight / (RRF_K + 1);
    results.forEach(({ id, score }, i) => {
      const entry = combined.get(id) || { id, score: 0, stages: {} };
      entry.score += weight / (RRF_K + i + 1);
      entry.stages[stage] = { rank: i + 1, score: Number(score.toFixed(4)) };
      combined.set(id, entry);
    });
  }
  return [...combined.values()]
    .map((e) => ({ ...e, score: Number((e.score / best).toFixed(4)) }))
    .sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
}

export function applyFilters(listings, f) {
  return listings.filter(
    (l) =>
      (!f.category || l.categoryId === f.category) &&
      (f.minPrice === undefined || l.pricePerHour >= f.minPrice) &&
      (f.maxPrice === undefined || l.pricePerHour <= f.maxPrice) &&
      (f.day === undefined || l.availability.some((w) => w.day === f.day)) &&
      (!f.mode || l.mode === f.mode || l.mode === "both") &&
      (!f.level || l.level === f.level),
  );
}

const SORTS = {
  price_asc: (a, b) => a.pricePerHour - b.pricePerHour,
  price_desc: (a, b) => b.pricePerHour - a.pricePerHour,
  newest: (a, b) => (a.createdAt < b.createdAt ? 1 : -1),
  rating: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount,
};
// "relevance" keeps the ranked order.
export const sortListings = (listings, sort) => (SORTS[sort] ? [...listings].sort(SORTS[sort]) : listings);
