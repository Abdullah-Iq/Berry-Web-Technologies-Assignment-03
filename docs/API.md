# Berry API

Base URL: `http://localhost:5000/api`. Import [berry.postman_collection.json](berry.postman_collection.json) into Postman to try it.

**Login.** Protected endpoints need `Authorization: Bearer <Firebase ID token>`. The server verifies the token with the Admin SDK and reads the role from Firestore.

**Errors** always look like this:

```json
{ "error": { "message": "phone: Enter a valid international phone number", "details": [{ "field": "phone", "message": "Enter a valid international phone number" }] } }
```

| Code | Meaning |
|---|---|
| 400 | The request is not valid |
| 401 | Not signed in, or the token expired |
| 403 | Signed in, but not allowed |
| 404 | Not found |
| 409 | Conflict, such as a time that was just booked |
| 429 | Too many requests |
| 503 | A service such as Paddle is not set up |

## Listings

| Method and path | Who | What |
|---|---|---|
| GET `/listings/search` | anyone | Hybrid search |
| GET `/listings/:id` | anyone | One visible listing |
| GET `/listings/:id/slots?date=2027-01-11&duration=60` | signed in | Free start times |
| GET `/listings/mine` | tutor | My listings |
| POST `/listings` | tutor | Create |
| PUT `/listings/:id` | owner | Replace |
| PATCH `/listings/:id/status` | owner | `{ "status": "active" or "paused" }` |
| DELETE `/listings/:id` | owner | Delete, if it has no open bookings |

**Search parameters:** `q`, `strategy` (`hybrid`, `keyword`, `fuzzy`, `semantic`), `category`, `minPrice`, `maxPrice`, `day` (0 = Sunday), `mode`, `level`, `sort` (`relevance`, `price_asc`, `price_desc`, `newest`, `rating`), `page`, `pageSize`.

`GET /listings/search?q=pyhton&maxPrice=2000`

```json
{
  "query": "pyhton", "strategy": "hybrid", "semantic": "firestore-knn",
  "corrections": { "pyhton": "python" },
  "total": 1, "page": 1, "pages": 1,
  "results": [{
    "id": "seed-5", "title": "Python for complete beginners", "pricePerHour": 1500,
    "match": { "score": 1, "stages": { "fuzzy": { "rank": 1, "score": 5.1 } } }
  }]
}
```

`semantic` is `firestore-knn`, `in-memory` (no vector index yet), `not-configured`, `failed` or `not-used`.

**Create a listing**

```json
{
  "title": "Calculus from first principles", "descriptionHtml": "<p>Limits, derivatives and integrals.</p>",
  "categoryId": "mathematics", "subjects": ["Calculus"], "languages": ["English"], "level": "university",
  "mode": "online", "pricePerHour": 2500, "availability": [{ "day": 1, "from": "16:00", "to": "20:00" }]
}
```

## Bookings

| Method and path | Who | What |
|---|---|---|
| POST `/bookings` | student | Request a lesson |
| PATCH `/bookings/:id` | the two people | `action`: `confirm`, `decline`, `complete` (tutor) or `cancel` (either) |
| POST `/bookings/:id/review` | student | `{ "rating": 5, "comment": "..." }` once, after completion |

`POST /bookings`

```json
{ "listingId": "seed-4", "start": "2027-01-11T14:00:00.000Z", "duration": 60, "mode": "online", "phone": "+923001234567", "note": "React basics" }
```

`201` returns the booking with `"status": "pending"`. `409` returns `That time has just been taken. Please choose another.`

## Payments

| Method and path | Who | What |
|---|---|---|
| POST `/payments/checkout` | student | `{ "bookingId": "..." }` returns `{ "transactionId": "txn_..." }`, which the website opens in Paddle's form |
| POST `/payments/sync` | student or tutor of the booking | `{ "bookingId": "..." }`. The server asks Paddle about the payment or refund and returns `{ "paymentStatus": "paid" }` |
| POST `/payments/webhook` | Paddle | Checked with Paddle's signature |

## Files

| Method and path | Who | What |
|---|---|---|
| POST `/uploads` | verified user | Form data: `file`, `purpose` (`avatar`, `listing`, `article`, `chat`), and `conversationId` for chat. 4 MB maximum |
| GET `/uploads/:id/url` | owner, chat member or admin | A link. For private files it expires in 10 minutes |

## Account and other

| Method and path | Who | What |
|---|---|---|
| DELETE `/me` | signed in within 5 minutes | Delete my account |
| POST `/me/sync` | signed in | Copy my new name and photo to listings and chats |
| POST `/conversations/:id/notify` | chat member | Notify the other person about my latest message |
| POST `/contact` | anyone, 5 per 15 minutes | Contact form |
| GET `/geo/geocode?address=Liberty Market Lahore` | signed in | Google Geocoding |
| GET `/health` | anyone | Is the server running |

## Admin

All need the admin role. Changes are recorded in `auditLogs`.

| Method and path | What |
|---|---|
| GET `/admin/stats` | Totals |
| GET `/admin/list/:collection?limit=15&after=ID` | Pages of `users`, `listings`, `bookings`, `reports`, `contactMessages`, `auditLogs` or `payments` |
| PATCH `/admin/users/:id` | `{ "role": "tutor" }` or `{ "status": "suspended" }` |
| PATCH `/admin/listings/:id` | `{ "hidden": true, "reason": "..." }` |
| PATCH `/admin/reports/:id` | `{ "status": "resolved" }` |
| PATCH `/admin/contact-messages/:id` | Mark as read |
| POST `/admin/categories`, PUT and DELETE `/admin/categories/:id` | Manage categories |
