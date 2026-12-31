// Rebuilds every listing's embedding, for example after adding GEMINI_API_KEY.
import { db } from "../src/config/firebase.js";
import { isConfigured } from "../src/services/embeddingService.js";
import { indexListing } from "../src/services/listingService.js";

if (!isConfigured()) throw new Error("Set GEMINI_API_KEY in backend/.env first.");
const { docs } = await db.collection("listings").get();
let done = 0;
for (const doc of docs) if (await indexListing(doc.id, doc.data())) done++;
console.log(`Indexed ${done} of ${docs.length} listings.`);
process.exit(done === docs.length ? 0 : 1);
