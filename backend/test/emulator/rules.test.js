// Firestore Security Rules tests. Needs the emulators: see README "Tests".
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, increment, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";

let env;
const as = (uid, verified = true) => env.authenticatedContext(uid, { email: `${uid}@x.com`, email_verified: verified }).firestore();
const user = (uid, role, status = "active") => ({ displayName: uid, email: `${uid}@x.com`, phone: "", photoURL: "", city: "", bio: "", interests: [], role, status });
const profile = (uid, role) => ({ displayName: uid, photoURL: "", role, bio: "", city: "" });
const chat = { participants: ["ann", "bob"], info: {}, unread: { ann: 0, bob: 0 }, lastReadAt: {}, deliveredAt: {}, lastMessage: null };
const message = (senderId, text = "hi") => ({ senderId, text, attachments: [], createdAt: serverTimestamp(), editedAt: null, deleted: false });

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-berry-rules",
    firestore: { host: "127.0.0.1", port: 8080, rules: readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8") },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    for (const [u, role, status] of [["ann", "student"], ["bob", "tutor"], ["eve", "student"], ["root", "admin"], ["sus", "student", "suspended"]]) {
      await setDoc(doc(db, "users", u), user(u, role, status));
      await setDoc(doc(db, "profiles", u), profile(u, role));
    }
    await setDoc(doc(db, "bookings/b1"), { participants: ["ann", "bob"], status: "confirmed" });
    await setDoc(doc(db, "whiteboards/b1"), { participants: ["ann", "bob"] });
    await setDoc(doc(db, "conversations/ann_bob"), chat);
    await setDoc(doc(db, "conversations/ann_bob/messages/m1"), { senderId: "ann", text: "old", attachments: [], createdAt: new Date(), editedAt: null, deleted: false });
    await setDoc(doc(db, "notifications/n1"), { userId: "ann", read: false, title: "t" });
    await setDoc(doc(db, "articles/draft"), { authorId: "bob", status: "draft", title: "Draft title", html: "x" });
    await setDoc(doc(db, "listings/hid"), { tutorId: "bob", visible: false });
    await setDoc(doc(db, "payments/p1"), { studentId: "ann", tutorId: "bob" });
    await setDoc(doc(db, "listingEmbeddings/l1"), { x: 1 });
  });
});
after(() => env.cleanup());

test("users: private to the owner and admins", async () => {
  await assertSucceeds(getDoc(doc(as("ann"), "users/ann")));
  await assertFails(getDoc(doc(as("eve"), "users/ann")));
  await assertSucceeds(getDoc(doc(as("root"), "users/ann")));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "users/ann")));
  await assertFails(getDocs(collection(as("ann"), "users")));
});
test("users: nobody can promote, unsuspend or edit someone else", async () => {
  await assertFails(updateDoc(doc(as("ann"), "users/ann"), { role: "admin" }));
  await assertFails(updateDoc(doc(as("sus"), "users/sus"), { status: "active" }));
  await assertFails(updateDoc(doc(as("ann"), "users/bob"), { displayName: "hacked" }));
  await assertFails(updateDoc(doc(as("ann"), "profiles/ann"), { role: "tutor" }));
  await assertSucceeds(updateDoc(doc(as("ann"), "users/ann"), { displayName: "Ann B" }));
});
test("sign-up: own uid only, never as admin, no extra fields", async () => {
  const create = (uid, role, extra = {}) => {
    const db = as(uid, false), batch = writeBatch(db);
    batch.set(doc(db, "users", uid), { ...user(uid, role), ...extra });
    batch.set(doc(db, "profiles", uid), profile(uid, role));
    return batch.commit();
  };
  await assertSucceeds(create("new1", "student"));
  await assertFails(create("new2", "admin"));
  await assertFails(create("new3", "student", { password: "secret" }));
});
test("bookings, payments, roles data: readable by the two people, writable only by the server", async () => {
  await assertSucceeds(getDoc(doc(as("ann"), "bookings/b1")));
  await assertFails(getDoc(doc(as("eve"), "bookings/b1")));
  await assertFails(updateDoc(doc(as("ann"), "bookings/b1"), { status: "completed" }));
  await assertSucceeds(getDoc(doc(as("bob"), "payments/p1")));
  await assertFails(getDoc(doc(as("eve"), "payments/p1")));
  await assertFails(getDoc(doc(as("root"), "listingEmbeddings/l1")));
});
test("notifications: only mine, only the read flag", async () => {
  await assertSucceeds(updateDoc(doc(as("ann"), "notifications/n1"), { read: true }));
  await assertFails(updateDoc(doc(as("ann"), "notifications/n1"), { title: "x" }));
  await assertFails(getDoc(doc(as("bob"), "notifications/n1")));
  await assertFails(setDoc(doc(as("ann"), "notifications/n2"), { userId: "bob", read: false }));
});
test("chat: participants only, honest sender, real timestamps", async () => {
  await assertFails(getDocs(collection(as("eve"), "conversations/ann_bob/messages")));
  await assertSucceeds(getDocs(query(collection(as("ann"), "conversations"), where("participants", "array-contains", "ann"))));
  await assertFails(setDoc(doc(as("ann"), "conversations/ann_bob/messages/f"), message("bob")));
  await assertFails(setDoc(doc(as("ann", false), "conversations/ann_bob/messages/g"), message("ann")));
  await assertFails(setDoc(doc(as("ann"), "conversations/ann_bob/messages/h"), { ...message("ann"), createdAt: new Date(0) }));
  const db = as("ann"), batch = writeBatch(db);
  batch.set(doc(db, "conversations/ann_bob/messages/m2"), message("ann"));
  batch.update(doc(db, "conversations/ann_bob"), { lastMessage: { id: "m2", senderId: "ann", text: "hi" }, lastMessageAt: serverTimestamp(), "unread.bob": increment(1), "unread.ann": 0 });
  await assertSucceeds(batch.commit());
});
test("chat: markers and edits belong to one person", async () => {
  const c = (u) => doc(as(u), "conversations/ann_bob");
  await assertSucceeds(updateDoc(c("bob"), { "deliveredAt.bob": serverTimestamp() }));
  await assertSucceeds(updateDoc(c("bob"), { "unread.bob": 0, "lastReadAt.bob": serverTimestamp() }));
  await assertFails(updateDoc(c("bob"), { "lastReadAt.ann": serverTimestamp() }));
  await assertFails(updateDoc(c("bob"), { "unread.ann": 50 }));
  await assertFails(updateDoc(c("bob"), { participants: ["bob", "eve"] }));
  await assertFails(updateDoc(doc(as("bob"), "conversations/ann_bob/messages/m1"), { text: "changed" }));
  await assertSucceeds(updateDoc(doc(as("ann"), "conversations/ann_bob/messages/m1"), { text: "new", editedAt: serverTimestamp() }));
});
test("chat: opening a new conversation", async () => {
  await assertSucceeds(getDoc(doc(as("eve"), "conversations/bob_eve")));
  await assertSucceeds(setDoc(doc(as("eve"), "conversations/bob_eve"), { ...chat, participants: ["bob", "eve"], unread: { bob: 0, eve: 0 } }));
  await assertFails(setDoc(doc(as("eve"), "conversations/ann_root"), { ...chat, participants: ["ann", "root"] }));
});
test("calls: only between the two people in a chat", async () => {
  const call = { conversationId: "ann_bob", participants: ["ann", "bob"], callerId: "ann", calleeId: "bob", status: "ringing", offer: {}, answer: null };
  await assertSucceeds(setDoc(doc(as("ann"), "calls/c1"), call));
  await assertSucceeds(getDocs(query(collection(as("bob"), "calls"), where("calleeId", "==", "bob"), where("participants", "array-contains", "bob"), where("status", "==", "ringing"))));
  await assertFails(getDoc(doc(as("eve"), "calls/c1")));
  await assertFails(setDoc(doc(as("eve"), "calls/c2"), { ...call, callerId: "eve", participants: ["bob", "eve"] }));
  await assertSucceeds(updateDoc(doc(as("bob"), "calls/c1"), { status: "active", answer: {} }));
});
test("whiteboard: participants only", async () => {
  const shape = (updatedBy) => ({ json: "{}", updatedBy });
  await assertSucceeds(setDoc(doc(as("bob"), "whiteboards/b1/objects/o1"), shape("bob")));
  await assertSucceeds(updateDoc(doc(as("ann"), "whiteboards/b1/objects/o1"), shape("ann")));
  await assertFails(setDoc(doc(as("eve"), "whiteboards/b1/objects/o2"), shape("eve")));
});
test("articles and tasks: right role, right owner", async () => {
  const article = (authorId) => ({ authorId, title: "A good title", html: "<p>x</p>", status: "published" });
  await assertSucceeds(setDoc(doc(as("bob"), "articles/a1"), article("bob")));
  await assertFails(setDoc(doc(as("ann"), "articles/a2"), article("ann")));
  await assertFails(getDoc(doc(as("ann"), "articles/draft")));
  await assertFails(deleteDoc(doc(as("ann"), "articles/a1")));
  await assertFails(getDoc(doc(as("ann"), "listings/hid")));
  const task = { userId: "ann", title: "Read", description: "", priority: "High", done: false };
  await assertSucceeds(setDoc(doc(as("ann"), "tasks/t1"), task));
  await assertFails(getDoc(doc(as("bob"), "tasks/t1")));
  await assertFails(setDoc(doc(as("bob"), "tasks/t2"), task));
  await assertFails(setDoc(doc(as("sus"), "tasks/t3"), { ...task, userId: "sus" }));
});
test("reports: anyone verified can file, only admins can read", async () => {
  const report = { reporterId: "ann", targetType: "listing", targetId: "x", reason: "Looks fake", status: "open" };
  await assertSucceeds(setDoc(doc(as("ann"), "reports/r1"), report));
  await assertFails(getDoc(doc(as("ann"), "reports/r1")));
  await assertSucceeds(getDoc(doc(as("root"), "reports/r1")));
});
