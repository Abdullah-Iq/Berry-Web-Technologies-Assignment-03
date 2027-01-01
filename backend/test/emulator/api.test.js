// API integration tests against the emulators, using freshly created users and listings.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, before, test } from "node:test";

process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080";
process.env.FIREBASE_PROJECT_ID = "demo-berry";
process.env.CLOUDINARY_API_KEY = "";
Object.assign(process.env, { PADDLE_API_KEY: "pdl_sdbx_fake_for_tests", PADDLE_WEBHOOK_SECRET: "fake_webhook_secret", PKR_PER_USD: "280", JINA_API_KEY: "fake_for_tests", SEMANTIC_MIN_SIMILARITY: "0.6" });
const { auth, db } = await import("../../src/config/firebase.js");
const { default: app } = await import("../../src/app.js");
const { candidateStarts } = await import("../../src/utils/slots.js");

const run = Date.now().toString(36);
const people = {};
let server, base, listing;

async function person(key, role, emailVerified = true) {
  const email = `${key}-${run}@test.example`, password = `pw-${run}-${key}1`;
  const { uid } = await auth.createUser({ email, password, emailVerified });
  await db.doc(`users/${uid}`).set({ displayName: `${key} person`, email, role, status: "active", phone: "", photoURL: "", createdAt: new Date() });
  await db.doc(`profiles/${uid}`).set({ displayName: `${key} person`, role, photoURL: "", bio: "", city: "" });
  const res = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  people[key] = { uid, email, token: (await res.json()).idToken };
}
async function call(who, method, path, body) {
  const form = body instanceof FormData;
  const res = await fetch(base + path, {
    method, body: form ? body : body && JSON.stringify(body),
    headers: { ...(who && { authorization: `Bearer ${people[who].token}` }), ...(body && !form && { "content-type": "application/json" }) },
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}
// Stand-ins for Paddle's sandbox and Jina, so these tests need no accounts and send nothing out.
// The fake Jina knows one thing: texts about zymurgy and about "brewing beer" mean the same.
const fakeVector = (text) => Array.from({ length: 768 }, (_, i) => Number(i === (/zymurgy|brewing beer/i.test(text) ? 0 : 1)));
let jinaDown = false;
const fake = { transactions: new Map(), adjustments: new Map() };
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(input.url || input);
  if (url.hostname === "api.jina.ai") {
    return jinaDown ? new Response("busy", { status: 503 }) : Response.json({ data: [{ embedding: fakeVector(JSON.parse(init.body).input[0]) }] });
  }
  if (!url.hostname.endsWith("paddle.com")) return realFetch(input, init);
  assert.equal(url.hostname, "sandbox-api.paddle.com");
  const [, kind, id] = url.pathname.split("/");
  const reply = (data, status = 200) => new Response(JSON.stringify({ data, meta: { request_id: "r", pagination: { has_more: false, per_page: 50, estimated_total: 1, next: "" } } }), { status, headers: { "content-type": "application/json" } });
  if (init.method === "POST") {
    const body = JSON.parse(init.body);
    const made = kind === "transactions"
      ? { ...body, id: `txn_${run}_${fake.transactions.size}`, status: "ready", origin: "api", currency_code: "USD", items: [], payments: [], details: { totals: { total: body.items[0].price.unit_price.amount }, line_items: [], tax_rates_used: [] } }
      : { ...body, id: `adj_${fake.adjustments.size}`, status: "pending_approval", items: [], totals: {} };
    fake[kind].set(kind === "transactions" ? made.id : body.transaction_id, made);
    return reply(made, 201);
  }
  if (kind === "adjustments") return reply([fake.adjustments.get(url.searchParams.get("transaction_id"))].filter(Boolean));
  return reply(fake.transactions.get(id));
};
const webhook = async (event_type, data, secret = process.env.PADDLE_WEBHOOK_SECRET) => {
  const body = JSON.stringify({ event_id: "evt_1", notification_id: "ntf_1", event_type, occurred_at: new Date().toISOString(), data });
  const ts = Math.floor(Date.now() / 1000);
  const h1 = createHmac("sha256", secret).update(`${ts}:${body}`).digest("hex");
  return (await realFetch(`${base}/payments/webhook`, { method: "POST", body, headers: { "content-type": "application/json", "paddle-signature": `ts=${ts};h1=${h1}` } })).status;
};
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, from: "00:00", to: "23:30" }));
const draft = (title) => ({
  title, descriptionHtml: "<p>A clear description of the lesson.</p><script>alert(1)</script>", categoryId: "test-cat", subjects: ["Testing"], languages: ["English"],
  level: "college", mode: "online", pricePerHour: 2000, availability: everyDay,
});
const slot = (days, index = 10) => {
  const date = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  return new Date(candidateStarts(everyDay, date, 60)[index]).toISOString();
};
const booking = (start) => ({ listingId: listing.id, start, duration: 60, mode: "online", phone: "+923001234567" });

before(async () => {
  await Promise.all([person("tutor", "tutor"), person("ali", "student"), person("sara", "student"), person("boss", "admin"), person("fresh", "student", false)]);
  await db.doc("categories/test-cat").set({ name: "Test category", icon: "🧪", description: "" });
  await new Promise((ok) => { server = app.listen(0, ok); });
  base = `http://127.0.0.1:${server.address().port}/api`;
  listing = (await call("tutor", "POST", "/listings", draft(`Zymurgy basics ${run}`))).body;
});
after(async () => { await db.doc("categories/test-cat").delete(); server.close(); });

test("authentication and roles", async () => {
  assert.equal((await call(null, "GET", "/listings/mine")).status, 401);
  assert.equal((await call("ali", "POST", "/listings", draft("Not allowed here"))).status, 403);
  assert.equal((await call("ali", "GET", "/admin/stats")).status, 403);
  assert.equal((await call("fresh", "POST", "/bookings", {})).status, 403);
  assert.equal((await call("boss", "GET", "/admin/stats")).status, 200);
});
test("listings are cleaned, validated and searchable with typos", async () => {
  assert.ok(!listing.descriptionHtml.includes("<script"));
  assert.equal((await call("tutor", "POST", "/listings", { ...draft("Bad price"), pricePerHour: -5 })).status, 400);
  const typo = await call(null, "GET", "/listings/search?q=zymurgi");
  assert.equal(typo.body.results[0].id, listing.id);
  assert.equal((await call(null, "GET", "/listings/search?q=zymurgy&maxPrice=100")).body.total, 0);
});
test("search by meaning, and search without the embedding service", async () => {
  const find = async (q, strategy = "hybrid") => (await call(null, "GET", `/listings/search?strategy=${strategy}&q=${encodeURIComponent(q)}`)).body;
  assert.equal((await find("brewing beer", "keyword")).total, 0, "no shared words");
  const found = await find("brewing beer");
  assert.equal(found.semantic, "firestore-knn");
  assert.equal(found.results[0].id, listing.id);
  jinaDown = true;
  const without = await find("zymurgy fundamentals");
  jinaDown = false;
  assert.equal(without.semantic, "failed");
  assert.equal(without.results[0].id, listing.id, "keyword search still answers");
});
test("an in-person booking keeps the meeting place", async () => {
  const made = await call("tutor", "POST", "/listings", { ...draft(`Face to face ${run}`), mode: "in-person", city: "Lahore", address: "12 Mall Road" });
  assert.equal(made.status, 201);
  const request = { ...booking(slot(11)), listingId: made.body.id };
  assert.equal((await call("ali", "POST", "/bookings", request)).status, 400);
  const booked = await call("ali", "POST", "/bookings", { ...request, mode: "in-person" });
  assert.equal(booked.status, 201);
  assert.equal(booked.body.place, "12 Mall Road, Lahore");
});
test("two students racing for one slot: exactly one wins", async () => {
  const start = slot(3);
  const results = await Promise.all([call("ali", "POST", "/bookings", booking(start)), call("sara", "POST", "/bookings", booking(start))]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const overlap = new Date(Date.parse(start) + 30 * 60000).toISOString();
  assert.equal((await call("sara", "POST", "/bookings", booking(overlap))).status, 409);
  const free = await call("sara", "GET", `/listings/${listing.id}/slots?date=${start.slice(0, 10)}&duration=60`);
  assert.ok(!free.body.slots.includes(start));
  const winner = results.find((r) => r.status === 201).body;
  const who = winner.studentId === people.ali.uid ? "ali" : "sara";
  assert.equal((await call(who, "PATCH", `/bookings/${winner.id}`, { action: "cancel" })).status, 200);
  assert.equal((await call("sara", "POST", "/bookings", booking(start))).status, 201, "a cancelled time is free again");
});
test("booking to payment to review", async () => {
  const { body: b } = await call("ali", "POST", "/bookings", booking(slot(5)));
  assert.equal((await call("ali", "PATCH", `/bookings/${b.id}`, { action: "confirm" })).status, 403);
  assert.equal((await call("sara", "PATCH", `/bookings/${b.id}`, { action: "cancel" })).status, 403);
  assert.equal((await call("tutor", "PATCH", `/bookings/${b.id}`, { action: "confirm" })).body.status, "confirmed");
  const pay = (who) => call(who, "POST", "/payments/checkout", { bookingId: b.id });
  const sync = async (who) => (await call(who, "POST", "/payments/sync", { bookingId: b.id })).body.paymentStatus;
  assert.equal((await pay("sara")).status, 403);
  const { transactionId } = (await pay("ali")).body;
  const transaction = fake.transactions.get(transactionId);
  assert.equal(transaction.details.totals.total, "714", "Rs 2,000 at 280 to the dollar");
  assert.equal((await pay("ali")).body.transactionId, transactionId, "an open checkout is reused");
  assert.equal(await sync("ali"), "unpaid", "asking to check does not make it paid");

  transaction.status = "completed";
  transaction.details.totals.total = "1";
  assert.equal((await call("ali", "POST", "/payments/sync", { bookingId: b.id })).status, 400, "wrong amount");
  transaction.details.totals.total = "714";
  transaction.origin = "web";
  assert.equal((await call("ali", "POST", "/payments/sync", { bookingId: b.id })).status, 400, "not made by this server");
  transaction.origin = "api";
  assert.equal(await webhook("transaction.completed", transaction, "wrong_secret"), 400);
  assert.equal((await db.doc(`bookings/${b.id}`).get()).get("paymentStatus"), "unpaid");
  const both = await Promise.all([sync("ali"), webhook("transaction.completed", transaction)]); // booking page and webhook together
  assert.deepEqual(both, ["paid", 200]);
  assert.equal((await pay("ali")).status, 409);

  // A second transaction paid from another tab is returned without touching the first.
  const second = { ...transaction, id: `txn_second_${run}` };
  assert.equal(await webhook("transaction.completed", second), 200);
  assert.ok(fake.adjustments.has(second.id));
  assert.equal(await sync("ali"), "paid");
  const notices = await db.collection("notifications").where("userId", "==", people.tutor.uid).where("type", "==", "payment").get();
  assert.equal(notices.size, 1);

  assert.equal((await call("tutor", "PATCH", `/bookings/${b.id}`, { action: "complete" })).status, 400, "not started yet");
  await db.doc(`bookings/${b.id}`).update({ start: new Date(Date.now() - 3600000) });
  assert.equal((await call("tutor", "PATCH", `/bookings/${b.id}`, { action: "complete" })).body.status, "completed");
  assert.equal((await call("ali", "POST", `/bookings/${b.id}/review`, { rating: 4, comment: "Very clear lesson" })).status, 201);
  assert.equal((await call("ali", "POST", `/bookings/${b.id}/review`, { rating: 1, comment: "Second try" })).status, 409);
  assert.equal((await call(null, "GET", `/listings/${listing.id}`)).body.ratingAvg, 4);
});
test("cancelled lessons are refunded, also when the payment arrives late", async () => {
  const status = async (id) => (await db.doc(`bookings/${id}`).get()).get("paymentStatus");
  for (const [day, paidFirst] of [[7, true], [13, false]]) {
    const { body: b } = await call("ali", "POST", "/bookings", booking(slot(day)));
    await call("tutor", "PATCH", `/bookings/${b.id}`, { action: "confirm" });
    const { transactionId } = (await call("ali", "POST", "/payments/checkout", { bookingId: b.id })).body;
    const transaction = Object.assign(fake.transactions.get(transactionId), { status: "completed" });
    const cancel = async () => assert.equal((await call("ali", "PATCH", `/bookings/${b.id}`, { action: "cancel" })).status, 200);
    if (!paidFirst) await cancel();
    assert.equal(await webhook("transaction.completed", transaction), 200);
    if (paidFirst) await cancel();
    assert.equal(await status(b.id), "refund-pending");
    const adjustment = fake.adjustments.get(transactionId);
    assert.equal(adjustment.type, "full");
    adjustment.status = "approved"; // in the sandbox Paddle does this every ten minutes
    if (paidFirst) await call("ali", "POST", "/payments/sync", { bookingId: b.id });
    else assert.equal(await webhook("adjustment.updated", adjustment), 200);
    assert.equal(await status(b.id), "refunded");
  }
});
test("uploads check real bytes, size and who may open a private file", async () => {
  const chatId = [people.ali.uid, people.tutor.uid].sort().join("_");
  await db.doc(`conversations/${chatId}`).set({ participants: [people.ali.uid, people.tutor.uid].sort() });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const form = (bytes, purpose, extra = {}) => {
    const f = new FormData();
    Object.entries({ purpose, ...extra }).forEach(([k, v]) => f.append(k, v));
    f.append("file", new Blob([bytes], { type: "image/png" }), "a.png");
    return f;
  };
  assert.equal((await call("ali", "POST", "/uploads", form(Buffer.from("not an image"), "avatar"))).status, 400);
  assert.equal((await call("ali", "POST", "/uploads", form(Buffer.alloc(5 * 1024 * 1024), "avatar"))).status, 400);
  assert.equal((await call("sara", "POST", "/uploads", form(png, "chat", { conversationId: chatId }))).status, 403);
  const { status, body } = await call("ali", "POST", "/uploads", form(png, "chat", { conversationId: chatId }));
  assert.equal(status, 201);
  assert.equal(body.url, "", "private files have no public link");
  assert.equal((await call("sara", "GET", `/uploads/${body.id}/url`)).status, 403);
  const { url } = (await call("tutor", "GET", `/uploads/${body.id}/url`)).body;
  const local = url.replace(/^http:\/\/[^/]+/, base.replace("/api", ""));
  assert.equal((await fetch(local)).status, 200);
  assert.equal((await fetch(local.split("?")[0])).status, 403);
});
test("admin tools: moderation, suspension, categories, paging", async () => {
  await call("boss", "PATCH", `/admin/listings/${listing.id}`, { hidden: true, reason: "Checking" });
  assert.equal((await call(null, "GET", `/listings/${listing.id}`)).status, 404);
  await call("boss", "PATCH", `/admin/listings/${listing.id}`, { hidden: false });
  assert.equal((await call(null, "GET", `/listings/${listing.id}`)).status, 200);
  assert.equal((await call("boss", "DELETE", "/admin/categories/test-cat")).status, 409);
  assert.equal((await call("boss", "PATCH", `/admin/users/${people.boss.uid}`, { role: "student" })).status, 400);
  const first = (await call("boss", "GET", "/admin/list/users?limit=2")).body;
  const second = (await call("boss", "GET", `/admin/list/users?limit=2&after=${first.next}`)).body;
  assert.ok(!first.results.some((u) => second.results.some((v) => v.id === u.id)));
  assert.equal((await call("boss", "PATCH", `/admin/users/${people.sara.uid}`, { status: "suspended" })).body.status, "suspended");
  assert.ok([401, 403].includes((await call("sara", "GET", `/listings/${listing.id}/slots?date=2027-01-04&duration=60`)).status), "a suspended user is locked out at once");
});
test("deleting an account removes private data and cancels lessons", async () => {
  const { body: b } = await call("ali", "POST", "/bookings", booking(slot(9)));
  assert.equal((await call("ali", "DELETE", "/me")).status, 204);
  assert.equal((await db.doc(`users/${people.ali.uid}`).get()).exists, false);
  await assert.rejects(auth.getUser(people.ali.uid));
  const kept = (await db.doc(`bookings/${b.id}`).get()).data();
  assert.deepEqual([kept.status, kept.studentName, kept.phone], ["cancelled", "Deleted user", ""]);
});
