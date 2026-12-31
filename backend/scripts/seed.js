// Creates realistic demo data. Safe to run again: every document has a fixed id.
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { auth, db } from "../src/config/firebase.js";
import { isConfigured } from "../src/services/embeddingService.js";
import { indexListing } from "../src/services/listingService.js";

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 8) throw new Error("Set SEED_PASSWORD (at least 8 characters) in backend/.env first.");

const people = [
  ["admin", "admin", "Sana Admin", "+923001110001", "Lahore", "Keeps Berry safe and tidy."],
  ["ayesha", "tutor", "Ayesha Khan", "+923001110002", "Lahore", "MSc Mathematics, eight years teaching O and A Level students."],
  ["bilal", "tutor", "Bilal Ahmed", "+923001110003", "Islamabad", "Software engineer who loves explaining how the web works."],
  ["hina", "tutor", "Hina Malik", "+923001110004", "Karachi", "IELTS trainer and creative writing coach."],
  ["omar", "student", "Omar Farooq", "+923001110005", "Lahore", "Second-year computer science student."],
  ["zara", "student", "Zara Siddiqui", "+923001110006", "Karachi", "Preparing for A Levels and IELTS."],
];
const categories = [
  ["mathematics", "Mathematics", "📐", "Algebra, calculus and statistics"],
  ["programming", "Programming", "💻", "Coding, web development and databases"],
  ["languages", "Languages", "🗣️", "Spoken and written languages, test preparation"],
  ["science", "Science", "🔬", "Physics, chemistry and biology"],
  ["arts", "Arts & Music", "🎨", "Drawing, design and music"],
];
const weekdays = (from, to) => [1, 2, 3, 4, 5].map((day) => ({ day, from, to }));
const weekend = [{ day: 6, from: "10:00", to: "18:00" }, { day: 0, from: "10:00", to: "18:00" }];
const LHR = { lat: 31.5204, lng: 74.3587 }, ISB = { lat: 33.6844, lng: 73.0479 }, KHI = { lat: 24.8607, lng: 67.0011 };
// tutor, category, title, subjects, level, mode, price, availability, city, location, description
const listings = [
  ["ayesha", "mathematics", "Calculus from first principles", ["Calculus", "Derivatives", "Integration"], "university", "both", 2500, weekdays("16:00", "21:00"), "Lahore", LHR, "Understand limits, derivatives and integrals through pictures and worked problems, not memorised formulas."],
  ["ayesha", "mathematics", "O Level Mathematics exam preparation", ["Algebra", "Geometry", "Trigonometry"], "school", "in-person", 1800, weekend, "Lahore", { lat: 31.4697, lng: 74.2728 }, "Past papers, timed practice and clear feedback on every mistake before your board exams."],
  ["ayesha", "mathematics", "Statistics for data and research", ["Statistics", "Probability", "SPSS"], "university", "online", 3000, weekdays("18:00", "21:00"), "", null, "Hypothesis tests, regression and probability for thesis work and data analysis."],
  ["bilal", "programming", "Build websites with React and Node.js", ["React", "Node.js", "JavaScript"], "university", "online", 3500, weekdays("19:00", "22:00"), "", null, "Create a full web application step by step: components, APIs, authentication and deployment."],
  ["bilal", "programming", "Python for complete beginners", ["Python", "Programming basics"], "school", "both", 1500, weekend, "Islamabad", ISB, "Write your first programs, games and small automations. No earlier coding experience needed."],
  ["bilal", "programming", "Data structures and algorithms in C++", ["C++", "DSA", "Algorithms"], "university", "online", 2800, weekdays("17:00", "20:00"), "", null, "Arrays, trees, graphs and complexity explained for university courses and job interviews."],
  ["bilal", "programming", "Databases and SQL made practical", ["SQL", "DBMS", "Firestore"], "college", "online", 2200, weekend, "", null, "Design tables, write queries and learn when a document database is the better choice."],
  ["hina", "languages", "IELTS preparation: band 7 and above", ["IELTS", "English", "Speaking"], "professional", "both", 3200, weekdays("14:00", "19:00"), "Karachi", KHI, "Mock tests for all four modules with personal feedback on your writing and speaking."],
  ["hina", "languages", "Confident spoken English", ["English", "Conversation"], "college", "online", 1200, weekdays("10:00", "14:00"), "", null, "Friendly conversation practice that builds fluency, pronunciation and confidence for interviews."],
  ["hina", "arts", "Watercolour painting for relaxation", ["Painting", "Watercolour"], "professional", "in-person", 1600, weekend, "Karachi", { lat: 24.8138, lng: 67.03 }, "Learn washes, colour mixing and simple landscapes in a calm studio."],
  ["ayesha", "science", "A Level Physics: mechanics and waves", ["Physics", "Mechanics", "Waves"], "college", "both", 2600, weekdays("15:00", "18:00"), "Lahore", { lat: 31.5497, lng: 74.3436 }, "Forces, motion and waves with experiments you can repeat at home."],
  ["hina", "science", "Biology for medical entry tests", ["Biology", "MDCAT", "Anatomy"], "college", "online", 2400, weekdays("09:00", "13:00"), "", null, "The human body, genetics and cells, focused on how questions are asked in MDCAT."],
];
const articles = [
  ["ayesha", "mathematics", "Five ways to stop fearing calculus", "<p>Calculus studies <strong>change</strong>. Start with a picture of a curve before any formula.</p><h2>Try this today</h2><ol><li>Sketch the function.</li><li>Draw a tangent by hand.</li><li>Estimate its slope.</li></ol><p>You have just found a derivative.</p>"],
  ["bilal", "programming", "What really happens when you open a website", "<p>Your browser is the <strong>client</strong>. It sends a request to a <strong>server</strong>, which returns a response.</p><h2>The journey</h2><ul><li>DNS finds the address.</li><li>The browser opens a secure connection.</li><li>HTML arrives, then CSS and JavaScript.</li></ul>"],
  ["hina", "languages", "A simple plan for IELTS Writing Task 2", "<p>Spend five minutes planning. Examiners reward a clear position more than rare vocabulary.</p><blockquote><p>One idea per paragraph, one example per idea.</p></blockquote>"],
];

const ids = {};
for (const [key, role, displayName, phone, city, bio] of people) {
  const email = `${key}@berry.example.com`;
  const fields = { displayName, password, emailVerified: true, disabled: false };
  const user = await auth.getUserByEmail(email).then((u) => auth.updateUser(u.uid, fields), () => auth.createUser({ email, ...fields }));
  ids[key] = user.uid;
  await db.doc(`users/${user.uid}`).set({ displayName, email, phone, photoURL: "", city, bio, interests: [], role, status: "active", createdAt: FieldValue.serverTimestamp() });
  await db.doc(`profiles/${user.uid}`).set({ displayName, photoURL: "", role, bio, city });
}
const nameOf = (key) => people.find((p) => p[0] === key)[2];
const categoryName = (id) => categories.find((c) => c[0] === id)[1];
for (const [id, name, icon, description] of categories) {
  await db.doc(`categories/${id}`).set({ name, icon, description, createdAt: FieldValue.serverTimestamp() });
}

let embedded = 0;
for (const [i, row] of listings.entries()) {
  const [tutor, categoryId, title, subjects, level, mode, pricePerHour, availability, city, location, descriptionText] = row;
  const listing = {
    title, categoryId, categoryName: categoryName(categoryId), subjects, level, mode, pricePerHour, availability, city, location,
    address: city, languages: ["English", "Urdu"], descriptionText, descriptionHtml: `<p>${descriptionText}</p>`, imageURL: "", imageFileId: null,
    tutorId: ids[tutor], tutorName: nameOf(tutor), tutorPhotoURL: "", status: "active", hidden: false, visible: true,
    ratingAvg: 0, ratingCount: 0, createdAt: Timestamp.fromMillis(Date.now() - i * 86400000), updatedAt: FieldValue.serverTimestamp(),
  };
  await db.doc(`listings/seed-${i + 1}`).set(listing);
  if (await indexListing(`seed-${i + 1}`, listing)) embedded++;
}
for (const [i, [author, categoryId, title, html]] of articles.entries()) {
  await db.doc(`articles/seed-${i + 1}`).set({
    title, html, categoryId, categoryName: categoryName(categoryId), status: "published",
    authorId: ids[author], authorName: nameOf(author), createdAt: Timestamp.fromMillis(Date.now() - i * 86400000), updatedAt: FieldValue.serverTimestamp(),
  });
}
// A finished, reviewed lesson so ratings and history are not empty.
const start = Timestamp.fromMillis(Date.now() - 7 * 86400000);
await db.doc("bookings/seed-1").set({
  listingId: "seed-1", listingTitle: listings[0][2], tutorId: ids.ayesha, tutorName: nameOf("ayesha"), studentId: ids.omar, studentName: nameOf("omar"),
  participants: [ids.ayesha, ids.omar], start, end: Timestamp.fromMillis(start.toMillis() + 3600000), duration: 60, mode: "online",
  phone: "+923001110005", note: "Help with limits please", price: 0, status: "completed", paymentStatus: "free", reviewed: true, createdAt: start,
});
await db.doc("whiteboards/seed-1").set({ participants: [ids.ayesha, ids.omar], title: listings[0][2], createdAt: start });
await db.doc("reviews/seed-1").set({
  bookingId: "seed-1", listingId: "seed-1", tutorId: ids.ayesha, studentId: ids.omar, studentName: nameOf("omar"), rating: 5,
  comment: "Limits finally make sense. The whiteboard sketches helped a lot.", createdAt: FieldValue.serverTimestamp(),
});
await db.doc("listings/seed-1").update({ ratingAvg: 5, ratingCount: 1 });

console.log(`Seeded ${people.length} users, ${categories.length} categories, ${listings.length} listings and ${articles.length} articles.`);
console.log(isConfigured() ? `${embedded} listings have embeddings.` : "No GEMINI_API_KEY, so semantic search is off. Add it and run: npm run reindex");
console.log(`Demo accounts (password is your SEED_PASSWORD): ${people.map((p) => `${p[0]}@berry.example.com (${p[1]})`).join(", ")}`);
