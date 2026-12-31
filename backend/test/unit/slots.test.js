import assert from "node:assert/strict";
import test from "node:test";
import { candidateStarts, lessonPrice, unitsFor } from "../../src/utils/slots.js";
import { bookingSchema, listingSchema } from "../../src/validators.js";

const monday = [{ day: 1, from: "09:00", to: "11:00" }];

test("slots follow the weekday and Pakistan time", () => {
  const starts = candidateStarts(monday, "2027-01-04", 60).map((s) => new Date(s).toISOString());
  assert.deepEqual(starts, ["2027-01-04T04:00:00.000Z", "2027-01-04T04:30:00.000Z", "2027-01-04T05:00:00.000Z"]);
  assert.deepEqual(candidateStarts(monday, "2027-01-05", 60), []);
});
test("overlapping lessons share a unit, back-to-back lessons do not", () => {
  const at = Date.parse("2027-01-04T04:00:00Z");
  const shares = (a, b) => a.some((u) => b.includes(u));
  assert.ok(shares(unitsFor(at, 60), unitsFor(at + 30 * 60000, 60)));
  assert.ok(!shares(unitsFor(at, 60), unitsFor(at + 60 * 60000, 60)));
});
test("price scales with length", () => assert.equal(lessonPrice(2000, 90), 3000));
test("request validation rejects bad input", () => {
  const ok = { listingId: "x", start: "2027-01-04T04:00:00.000Z", duration: 60, mode: "online", phone: "+923001234567" };
  assert.ok(bookingSchema.safeParse(ok).success);
  assert.ok(!bookingSchema.safeParse({ ...ok, phone: "0300" }).success);
  assert.ok(!bookingSchema.safeParse({ ...ok, duration: 45 }).success);
  assert.ok(!bookingSchema.safeParse({ ...ok, listingId: "a/b" }).success);
  assert.ok(!listingSchema.safeParse({}).success);
});
