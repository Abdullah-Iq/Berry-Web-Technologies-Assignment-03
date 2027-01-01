# Berry: tutoring marketplace

Berry helps students in Pakistan find, book and learn from tutors. Students search by meaning as well as keywords, chat or call a tutor, book a free time, pay, and learn on a shared live whiteboard. Tutors manage listings, bookings and free articles. Admins keep the marketplace safe.

**Live app:** _add your URL_ · **API:** _add your URL_ · **Report:** [docs/REPORT.pdf](docs/REPORT.pdf) · **API reference:** [docs/API.md](docs/API.md)

Web Technology semester project. It grew out of Berry Assignments 01 to 03: the brand, pages and Workspace (now the Study planner) were carried over and rebuilt in React.

## Technology

| Layer | Used |
|---|---|
| Frontend | React, Vite, React Router, Tailwind CSS, Context API |
| Backend | Node.js, Express, Firebase Admin SDK, Zod |
| Database and login | Cloud Firestore, Firebase Authentication (email and Google) |
| Files | Cloudinary, uploaded through the server |
| Search | Keyword + Fuse.js + Jina AI embeddings with Firestore vector search |
| Extras | CKEditor 5, Fabric.js, WebRTC, Paddle (sandbox), Google Maps or OpenStreetMap, react-select, react-phone-number-input |

## Folders

```text
backend/
  src/config        environment and Firebase Admin
  src/routes        URLs and their middleware
  src/controllers   read the request, send the response
  src/services      business logic (search, bookings, payments, storage...)
  src/middleware    login, roles, validation, errors
  scripts/          seed data, make an admin, rebuild embeddings
  test/             unit tests, and rules/API tests for the emulators
frontend/src/
  pages/            public, auth, app and admin pages
  components/       layout, ui, chat, canvas and maps
  context/          shared state: login, notifications, calls, toasts
  hooks/  routes/  config/  utils/
firestore.rules     who can read and write what
firestore.indexes.json
```

## Set up

You need Node.js 20 or newer.

1. **Firebase.** In the [console](https://console.firebase.google.com) create a project, then:
   - Authentication > Sign-in method: turn on **Email/Password** and **Google**.
   - Firestore Database: create the **(default)** database in production mode.
   - Project settings > General: add a **Web app** and copy its config into `frontend/.env`.
   - Project settings > Service accounts: **Generate new private key**. Save it as `backend/service-account.json` (Git ignores it).
2. **Environment files.** Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, then fill them in. See the table below.
3. **Rules and indexes.** From the project folder:
   ```
   npx firebase-tools login
   npx firebase-tools deploy --only firestore --project YOUR_PROJECT_ID
   ```
   Wait until every index says **Enabled** in the console.
4. **Install, seed and run.**
   ```
   cd backend
   npm install
   npm run seed
   npm run dev
   ```
   In a second terminal:
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173.

### Environment variables

| File | Name | Needed for |
|---|---|---|
| backend | `FIREBASE_PROJECT_ID`, and `FIREBASE_SERVICE_ACCOUNT_PATH` or `FIREBASE_SERVICE_ACCOUNT_JSON` | everything |
| backend | `CLIENT_URL`, `CORS_ORIGINS` | the website's address |
| backend | `JINA_API_KEY` | semantic search ([free key](https://jina.ai/api-dashboard/key-manager), non-commercial use). After adding it run `npm run reindex` |
| backend | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | uploads. Without them, development saves to a local folder |
| backend | `PADDLE_API_KEY` (contains `_sdbx`), `PADDLE_WEBHOOK_SECRET`, `PKR_PER_USD` | payments. See "Payments" below |
| backend | `GOOGLE_MAPS_SERVER_KEY` | "Find on map" (Geocoding API) |
| backend | `SEED_PASSWORD` | password for the demo accounts |
| frontend | `VITE_API_URL`, `VITE_FIREBASE_*` | everything |
| frontend | `VITE_PADDLE_CLIENT_TOKEN` (`test_...`) | the payment form |
| frontend | `VITE_GOOGLE_MAPS_API_KEY`, `VITE_GOOGLE_MAP_ID` | Google Maps. Without them, OpenStreetMap is used |

### Payments

Berry uses a [Paddle sandbox](https://sandbox-vendors.paddle.com/signup) account, so no real money moves.

1. **Settings > Authentication**: make an API key with read and write permission for transactions and adjustments, and a client-side token.
2. **Checkout > Checkout settings > Default payment link**: enter your website's address and save. Paddle refuses every payment until this is set, and it does not accept `localhost`.
3. Put the API key in `backend/.env` and the token in `frontend/.env`, then restart both servers.

Paddle cannot charge in rupees. Prices are converted to US dollars at the fixed rate in `PKR_PER_USD`, with a minimum of US$0.70. The webhook is optional on your own computer, because the booking page also asks the server to check with Paddle.

Paddle does not accept businesses that mainly sell human services, so a real launch would need another provider.

### Google Maps

The free [Maps Demo Key](https://developers.google.com/maps/documentation/javascript/demo-key) needs no billing account but allows only 100 requests a day for each service. With a normal key, which needs billing, turn on **Maps JavaScript API**, **Places API (New)**, **Routes API** and **Geocoding API**. Limit the browser key to your website addresses and the server key to the Geocoding API.

## Demo accounts

`npm run seed` creates these. The password is whatever you set as `SEED_PASSWORD`; share it with your instructor privately, not here.

| Email | Role |
|---|---|
| admin@berry.example.com | admin |
| ayesha@, bilal@, hina@berry.example.com | tutor |
| omar@, zara@berry.example.com | student |

To make your own account an admin, sign up, then run `npm run make-admin -- you@example.com`.

Test card for Paddle's sandbox: `4242 4242 4242 4242`, any future date, any CVC.

## Tests

```
cd backend
npm test
```

The rules and API tests need the Firebase emulators, which need Java 25 or newer. Run `npm run emulators` in one terminal and `npm run test:emulator` in another.

## Deploy to Vercel

Create two Vercel projects from the same repository. `backend/vercel.json` runs the API in Mumbai (`bom1`), next to the Firestore database. Change it if your database is elsewhere.

1. **Backend:** root directory `backend`. Add the backend variables. Use `FIREBASE_SERVICE_ACCOUNT_JSON` (the whole file on one line) instead of the path. Set `NODE_ENV` to `production`.
2. **Frontend:** root directory `frontend`. Set `VITE_API_URL` to `https://YOUR-API.vercel.app/api` plus the Firebase values.
3. Set the backend's `CLIENT_URL` and `CORS_ORIGINS` to the frontend's address and redeploy.
4. Firebase > Authentication > Settings > **Authorized domains**: add the frontend's domain.
5. Paddle sandbox > Notifications: add the URL `https://YOUR-API.vercel.app/api/payments/webhook` for `transaction.completed` and `adjustment.updated`. Put its secret key in `PADDLE_WEBHOOK_SECRET`. Change the default payment link to the live website.
6. Cloudinary > Settings > Security: allow delivery of PDF files if you want PDF chat attachments on a free account.

## Known limits

- Search loads up to 1,000 live listings into the server's memory for keyword and fuzzy matching. A larger site would need a search service.
- Chat search covers the latest 500 messages of a conversation.
- Calls use a public STUN server. Some strict networks also need a TURN relay.
- If two people move the same whiteboard shape at once, the last change wins.
