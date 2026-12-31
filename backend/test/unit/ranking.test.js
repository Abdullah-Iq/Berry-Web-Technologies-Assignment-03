import assert from "node:assert/strict";
import test from "node:test";
import { applyFilters, buildIndex, cosineSimilarity, fuse, fuzzySearch, keywordSearch, sortListings } from "../../src/services/ranking.js";

const make = (id, title, subjects, pricePerHour, extra = {}) => ({
  id, title, subjects, pricePerHour, categoryName: "", tutorName: "", city: "", descriptionText: "",
  availability: [{ day: 1, from: "09:00", to: "12:00" }], mode: "online", level: "school", categoryId: "c", ratingAvg: 0, ratingCount: 0, ...extra,
});
const data = [
  make("calc", "Calculus made simple", ["Mathematics", "Calculus"], 1500),
  make("chem", "Organic chemistry", ["Chemistry"], 2000, { mode: "both" }),
  make("react", "React and JavaScript", ["Programming"], 3000, { categoryId: "code" }),
];
const index = buildIndex(data);

test("keyword finds exact words only", () => {
  assert.equal(keywordSearch(index, "chemistry")[0].id, "chem");
  assert.equal(keywordSearch(index, "chemstry").length, 0);
});
test("fuzzy tolerates typos and partial words, and reports the correction", () => {
  const typo = fuzzySearch(index, "chemstry");
  assert.equal(typo.results[0].id, "chem");
  assert.equal(typo.corrections.chemstry, "chemistry");
  assert.equal(fuzzySearch(index, "calcu").results[0].id, "calc");
  assert.equal(fuzzySearch(index, "zzzzqq").results.length, 0);
});
test("fusion rewards agreement between stages and scores the perfect hit 1", () => {
  const out = fuse({ keyword: [{ id: "a", score: 9 }], fuzzy: [{ id: "a", score: 5 }], semantic: [{ id: "b", score: 0.9 }, { id: "a", score: 0.8 }] });
  assert.equal(out[0].id, "a");
  assert.deepEqual(Object.keys(out[0].stages), ["keyword", "fuzzy", "semantic"]);
  assert.equal(fuse({ keyword: [{ id: "a", score: 1 }], semantic: [] })[0].score, 1);
});
test("filters combine, and mode 'both' matches either", () => {
  assert.deepEqual(applyFilters(data, { minPrice: 1600, maxPrice: 2500 }).map((l) => l.id), ["chem"]);
  assert.deepEqual(applyFilters(data, { mode: "in-person" }).map((l) => l.id), ["chem"]);
  assert.equal(applyFilters(data, { day: 2 }).length, 0);
});
test("sorting by price works both ways", () => {
  assert.equal(sortListings(data, "price_asc")[0].id, "calc");
  assert.equal(sortListings(data, "price_desc")[0].id, "react");
});
test("cosine similarity", () => {
  assert.equal(cosineSimilarity([1, 0], [2, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
});
