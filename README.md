# MediSlot — Clinic Appointment Booking System

ITUE301 Set B Practical Examination — **Task 1 & Task 2**

## Tech Stack

- **React 19** + **Vite 6** (JavaScript / JSX)
- **React Router DOM v7** (`BrowserRouter`, `Routes`, `Route`, `NavLink`, `Link`, `Navigate`)
- **React Context API**, **`useState`**, **`useEffect`**, **`React.lazy`**, and **`Suspense`**
- **Lucide React** icons
- **CSS3** (responsive layout with deep navy `#0F172A`, teal `#0D9488`, and light slate `#F8FAFC` theme)

---

## Installation & Execution

### 1. Configure Environment Variables

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

### 2. Install Dependencies

```bash
cd frontend
npm install
```

### 3. Run the Temporary Development Mock API (Task 2)

Because the Express/MongoDB backend is implemented in Task 3, Task 2 includes a standalone development-only Node HTTP mock server (`frontend/mock-api/server.mjs`) that implements the exact `/api/v1` contract:

```bash
cd frontend
npm run mock-api
```

### 4. Run the Frontend

In a separate terminal:

```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser.

To build and preview the production bundle:

```bash
cd frontend
npm run build
npm run preview
```

### Switching to the Real Express Backend (Task 3)

No frontend source code changes are needed to switch to the real backend:
1. Stop `npm run mock-api`.
2. Start the Express backend on port `5000` (or update `VITE_API_URL` in `frontend/.env`).

---

## Demo Accounts (Mock Auth)

| Role | Email | Password |
|---|---|---|
| Patient | `patient@medislot.in` | `patient123` |
| Doctor | `doctor@medislot.in` | `doctor123` |

---

## Task 2 Implementation Summary

- **API Service (`frontend/src/services/api.js`)**: Centralized `fetch` wrapper reading `import.meta.env.VITE_API_URL`, attaching `Authorization: Bearer ${token}`, parsing JSON responses, preserving server error messages, exposing HTTP status codes via `ApiError`, and handling network errors gracefully.
- **API Endpoints Consumed**:
  - `GET /api/v1/doctors` — Fetch available/unavailable specialists and consultation fees.
  - `GET /api/v1/appointments/my` — Fetch authenticated patient's appointments.
  - `POST /api/v1/appointments` — Create an appointment (`doctorId`, `date`, `timeSlot`, `visitType`), handling `201` confirmation and `409` slot conflicts.
  - `PATCH /api/v1/appointments/:id/cancel` — Cancel a booked appointment and update only the affected item in state.
- **Expected Response Contract**:
  - Success: `{ "success": true, "data": ... }`
  - Error: `{ "success": false, "message": "..." }`
- **Loading, Error & Empty States (`MyAppointmentsPage.jsx`, `BookAppointmentPage.jsx`)**:
  - Skeleton loading cards matching appointment card dimensions.
  - Error state card with `"Unable to load your appointments. Please try again."` and a Retry button; HTTP `401` triggers `logout()` and redirects to `/`.
  - Distinct empty states for zero appointments vs. zero filter matches.
- **Combined Client-Side Filtering (`MyAppointmentsPage.jsx`)**:
  - `statusFilter` (`All`, `booked`, `checked-in`, `in-consultation`, `completed`, `cancelled`) and `visitTypeFilter` (`All`, `in-person`, `video`) operate simultaneously on already-fetched data during render with zero extra API requests.
- **Cancellation Flow (`MyAppointmentsPage.jsx`)**:
  - Clicking Cancel opens a confirmation modal; confirming sends `PATCH /api/v1/appointments/:id/cancel`, disables the button during flight, preserves populated `doctorId` info, updates only the cancelled card in state, and displays a toast notification.

---

## Task 2 – Lazy Loading Performance

`DoctorPanel` was converted from a static import to `React.lazy(() => import("./pages/DoctorPanel"))` wrapped in `<Suspense>` inside `ProtectedRoute`.

| Build configuration | Main JS bundle | Gzipped size |
|---|---:|---:|
| Before lazy loading | `302.96 kB` (`index-DoVeaoL5.js`) | `92.52 kB` |
| After lazy loading | `310.95 kB` (`index-jBcHDg7D.js`) | `95.01 kB` |

- **DoctorPanel chunk filename:** `dist/assets/DoctorPanel-rmpUOTDB.js`
- **DoctorPanel chunk size:** `5.64 kB` (`1.56 kB` gzipped)
- **Main bundle size difference:** `+7.99 kB` (`+2.49 kB` gzipped)
- **Percentage change in main bundle size (`((beforeSize - afterSize) / beforeSize) * 100`):** `-2.64%` (a `2.64%` increase in the main bundle between Task 1 and Task 2 because Task 2 added `src/services/api.js`, filter/modal/skeleton logic in `MyAppointmentsPage.jsx`, and doctor fetching/modal/conflict handling in `BookAppointmentPage.jsx`, while extracting `5.64 kB` of `DoctorPanel` out into its own lazy chunk).

### How Route-Based Code Splitting Helps

Route-based code splitting moves `DoctorPanel` into a separate chunk (`DoctorPanel-rmpUOTDB.js`) instead of bundling it into the initial `index-*.js` download. Patients and unauthenticated visitors on `/`, `/my-appointments`, and `/book` never download the doctor dashboard code; the browser fetches `DoctorPanel-rmpUOTDB.js` on demand only when an authorized doctor navigates to `/doctor`.

### Evidence Files

- Build output before lazy loading: `evidence/task2/build-before-lazy-loading.txt`
- Build output after lazy loading: `evidence/task2/build-after-lazy-loading.txt`

### Manual Chrome DevTools Verification Steps (`npm run preview`)

1. Run `cd frontend && npm run build && npm run preview` and open the preview URL in Chrome.
2. Open Chrome DevTools → **Network** tab → check **Disable cache**, set throttling to **Slow 3G**, and filter by **JS**.
3. Load `/` or sign in as a patient (`/my-appointments`) — confirm `DoctorPanel-*.js` is **not** requested.
4. Sign in as a doctor (or navigate to `/doctor` via the **Doctor Panel** link) — confirm `DoctorPanel-*.js` is downloaded on demand.

---

## Task 3 – Express REST API, Middleware Pipeline & JWT Authentication

### Backend Installation & Execution

**Backend (Terminal 1):**

```bash
cd backend
npm install
npm run seed
npm start
```

**Frontend (Terminal 2):**

```bash
cd frontend
npm install
npm run dev
```

### Backend Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/medislot
JWT_SECRET=replace_with_secure_random_secret
CLIENT_URL=http://localhost:5173
```

### Mandatory REST Endpoints

| Method | Endpoint | Access |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Public (registers `patient` role only) |
| `POST` | `/api/v1/auth/login` | Public |
| `GET` | `/api/v1/doctors` | Public |
| `PATCH` | `/api/v1/doctors/:id` | Doctor only |
| `POST` | `/api/v1/appointments` | Patient only |
| `GET` | `/api/v1/appointments/my` | Patient only |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Appointment owner only |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor only |

### Middleware Execution Order (`backend/server.js`)

1. `requestLogger` — Logs `[METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]` on `res.on("finish")` (registered before body parsing so malformed JSON requests are also logged).
2. `cors` — Allows requests from `CLIENT_URL` (`http://localhost:5173`).
3. `express.json()` — Parses JSON request bodies.
4. Application routes (`/api/v1/auth`, `/api/v1/doctors`, `/api/v1/appointments`), applying `authGuard`, `authorize(...)`, and `validateAppointment` per route.
5. `notFound` — Returns HTTP `404` `{ success: false, message: "Route not found" }`.
6. `errorHandler` — Global 4-parameter error handler returning structured JSON without leaking stack traces or raw DB errors.

### Authentication & Authorization

- **3-Round Password Salting + Bcrypt (`backend/utils/passwordHash.js`)**: Before hashing with **bcrypt** (10 cost rounds), `hashPassword()` generates 3 independent 16-byte random cryptographic salts (`crypto.randomBytes(16)`) and applies 3 sequential HMAC-SHA256 salting rounds, storing `3salt$<salt1>$<salt2>$<salt3>$<bcryptHash>` with `select: false` on `User` so that no two stored password hashes in MongoDB are ever identical. `verifyPassword()` replays the 3 salting rounds and verifies via `bcrypt.compare()` (with fallback support for existing `$2b$` hashes).

```text
Registration / Seed (hashPassword)
────────────────────────────────────────────────────────────────────────────────
plainPassword
   │
   ├─► [Round 1] HMAC-SHA256(salt1, plainPassword) ──► digest1   (salt1 = 16 random bytes)
   ├─► [Round 2] HMAC-SHA256(salt2, digest1)       ──► digest2   (salt2 = 16 random bytes)
   ├─► [Round 3] HMAC-SHA256(salt3, digest2)       ──► digest3   (salt3 = 16 random bytes)
   └─► [Bcrypt]  bcrypt.hash(digest3, 10 rounds)   ──► bcryptHash
                                                          │
   Stored in MongoDB (User.password):                     ▼
   "3salt$<salt1>$<salt2>$<salt3>$<bcryptHash>"

Login Verification (verifyPassword)
────────────────────────────────────────────────────────────────────────────────
storedHash ──► split into [salt1, salt2, salt3] + bcryptHash
candidatePassword ──► replay Round 1 ─► Round 2 ─► Round 3 ──► digest3
                                                                  │
                      bcrypt.compare(digest3, bcryptHash) ◄───────┘
                         └─► true (200 JWT) / false (401 Unauthorized)
```

- `POST /api/v1/auth/login` signs an **HS256 JWT** with payload `{ id, role }` and `expiresIn: "1h"`.
- `authGuard` verifies `Authorization: Bearer <token>` and attaches `req.user = { id, role }` (`401` on missing/invalid/expired tokens).
- `authorize(...roles)` enforces role-based access control (`403` when authenticated user's role is not permitted).

### Task 3 – Richardson Maturity Model

The MediSlot REST API achieves Richardson Maturity Model Level 2 because it uses resource-oriented URLs, appropriate HTTP methods and meaningful HTTP status codes.
It does not achieve Level 3 because its responses do not implement HATEOAS hypermedia links.

- **Level 0:** Single endpoint (e.g., one RPC-style endpoint handling all actions).
- **Level 1:** Resource-based endpoints (`/auth`, `/doctors`, `/appointments`).
- **Level 2:** HTTP methods (`GET`, `POST`, `PATCH`) and meaningful status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`).
- **Level 3:** Hypermedia controls (HATEOAS links inside responses — not implemented).

### Postman Collection & Verified API Test Results

Import `MediSlot.postman_collection.json` and `MediSlot.postman_environment.json` into Postman (`baseUrl = http://localhost:5000/api/v1`).

All **32 automated HTTP checks** against the live Express + MongoDB server passed:
- Auth (`register` 201, duplicate email 409, missing fields 400, `role: "admin"` forced to `patient`, patient/doctor `login` 200, wrong password 401, missing/invalid/expired JWT 401).
- Doctors (`GET /doctors` 200, doctor `PATCH` 200, patient `PATCH` 403, invalid ID 400, nonexistent 404).
- Appointments (valid booking 201, invalid `doctorId`/past date/invalid calendar date `2026-02-30`/invalid slot/invalid visitType 400, doctor booking 403, duplicate slot 409, `GET /appointments/my` 200, owner cancel 200, non-owner cancel 403, re-cancel 400, doctor status progression 200, patient status update 403, invalid status transition 400).
- Global middleware (unknown route 404, malformed JSON 400, `requestLogger` timing output, zero password/stack leaks).

---

## Task 4 – MongoDB Schema Design and Business Rules

### Database Connection & Collection Names

- Connects via Mongoose using `process.env.MONGO_URI` (`mongodb://127.0.0.1:27017/medislot`) before starting Express.
- Explicit collection names (preventing Mongoose pluralization): `User`, `Doctor`, `Appointment`, all with `{ timestamps: true }`.

### Entity Relationship Diagram

```text
User (Patient)
      |
      | 1 to many
      |
Appointment
      |
      | many to 1
      |
Doctor
```

### Schemas & Validation Rules

- **`User` (`backend/models/User.js`)**: `name` (required), `email` (required, `unique`, `lowercase`), `password` (required, `select: false`, 3-round cryptographic salting + 10-round bcrypt), `phone` (10-digit `/^\d{10}$/`), `role` (enum `["patient", "doctor", "admin"]`, default `"patient"`).
- **`Doctor` (`backend/models/Doctor.js`)**: `name` (required), `specialization` (required), `consultationFee` (required, `min: 100`, `max: 5000`), `isAvailable` (default `true`). Updates run with `{ new: true, runValidators: true }`.
- **`Appointment` (`backend/models/Appointment.js`)**: `appointmentNo` (required, `unique`, `MS*`), `patientId` (`ObjectId` → `User`), `doctorId` (`ObjectId` → `Doctor`), `date` (`Date`, normalized to UTC midnight), `timeSlot` (enum of 8 clinic slots), `visitType` (`in-person` | `video`, default `in-person`), `fee` (`Number`, `min: 0`, calculated server-side), `status` (enum `booked` | `checked-in` | `in-consultation` | `completed` | `cancelled`, default `booked`).

### Compound & Unique Indexes (Verified in MongoDB)

- `User`: `{ email: 1 }` (`unique: true`)
- `Appointment`:
  1. `{ appointmentNo: 1 }` (`unique: true`)
  2. `{ doctorId: 1, date: 1, timeSlot: 1 }` — Optimizes slot-clash lookups (non-unique so cancelled slots can be rebooked).
  3. `{ patientId: 1, date: -1 }` — Optimizes patient appointment history sorted newest first.

> **Concurrency Note:** The current `Appointment.findOne(...)` followed by `Appointment.create(...)` conflict check prevents sequential double bookings, but an ordinary non-unique compound index does not guarantee protection against simultaneous concurrent requests (race conditions). Distributed concurrency protection is addressed in Task 5.

### Business Rules & Mongoose Error Mapping

- **Booking (`POST /api/v1/appointments`):** Validates input in `validateAppointment`, checks doctor existence & `isAvailable`, normalizes date to `YYYY-MM-DDT00:00:00.000Z`, checks non-cancelled slot conflicts (`status: { $ne: "cancelled" }`), computes fee server-side (`80%` rounded for `video`, `100%` for `in-person`), generates `MS*` `appointmentNo`, and returns `201` with populated `doctorId`.
- **Cancellation (`PATCH /api/v1/appointments/:id/cancel`):** Owner-only (`403` otherwise), allowed only when `status === "booked"` (`400` otherwise), executed via atomic `findOneAndUpdate`. Cancelled appointments remain in history and their slots become rebookable.
- **Status Progression (`PATCH /api/v1/appointments/:id/status`):** Doctor-only strict linear transition (`booked → checked-in → in-consultation → completed`) via `NEXT_STATUS` map and atomic `findOneAndUpdate`.
- **Retrieval (`GET /api/v1/appointments/my`):** Uses `.sort({ date: -1 }).populate("doctorId", "name specialization")`.
- **Error Mapping (`backend/middleware/errorHandler.js`):** Maps `ValidationError` → `400` with `errors[]`, duplicate key `11000` → `409`, `CastError` → `400`, and unexpected errors → `500` without exposing stack traces.

### Task 4 Verification Results

- **Collections verified:** `["User", "Appointment", "Doctor"]`
- **Indexes verified:** `User.email` (unique), `Appointment.appointmentNo` (unique), `Appointment.{doctorId:1, date:1, timeSlot:1}`, `Appointment.{patientId:1, date:-1}`
- **Schema & ErrorHandler tests:** **12 / 12 passed**
- **Live HTTP API business-rule tests:** **33 / 33 passed**
- **Frontend production build (`npm run build`):** Passed (`DoctorPanel` remains lazy-loaded)

---

## Task 5 – In-Memory Caching

- **`backend/config/cache.js`**: Configures a single shared `NodeCache` instance with a **60-second TTL** (`stdTTL: 60`, `checkperiod: 30`) so cached entries expire automatically.
- **Cache Key (`doctors:all`)**: `GET /api/v1/doctors` checks `cache.get("doctors:all")`:
  - **Cache HIT**: Returns cached plain objects immediately with `X-Cache: HIT` (no MongoDB query).
  - **Cache MISS**: Queries MongoDB via `Doctor.find(...).lean()`, stores the result under `"doctors:all"`, and returns `X-Cache: MISS`.
- **Cache Invalidation**: `PATCH /api/v1/doctors/:id` calls `cache.del("doctors:all")` only after a successful MongoDB availability update, ensuring patients never see stale availability while avoiding unnecessary invalidation on failed/unauthorized requests.
- **CORS**: `backend/server.js` exposes `X-Cache` via `exposedHeaders: ["X-Cache"]`.

## Task 5 – Response-Time Measurements

Provisional timings measured using Node HTTP `fetch` against the live Express + MongoDB backend (`GET /api/v1/doctors`), invalidating via `PATCH /api/v1/doctors/:id` between attempts (repeat in Postman to capture GUI screenshots):

| Attempt | Cache MISS (ms) | Cache HIT (ms) |
|---|---:|---:|
| 1 | 3.40 | 2.26 |
| 2 | 3.87 | 1.88 |
| 3 | 3.03 | 1.20 |
| Average | 3.43 | 1.78 |

Cache HIT requests reduced average response time from `3.43 ms` to `1.78 ms` (`48.1%` faster) because they avoid MongoDB queries, though actual improvement depends on the testing environment and dataset size.

## Task 5 – Event-Driven Processing

- **Custom EventEmitter (`backend/events/appointmentEvents.js`)**: Defines `AppointmentEvents extends EventEmitter` and exports a single shared instance.
- **Non-Blocking Emission (`backend/controllers/appointmentController.js`)**: Emits `"appointment-booked"` with `{ appointmentNo, doctorName, date, timeSlot }` only after `Appointment.create(...)` succeeds; does not `await` reminder processing.
- **Asynchronous Listener (`backend/listeners/reminderListener.js`)**: Registered once in `backend/server.js`, logs `[REMINDER] start <appointmentNo>`, awaits a 2-second Promise delay, logs `[REMINDER] done <appointmentNo>`, and catches errors internally so reminder failures never crash the server or affect booking responses.

## Task 5 – Scaling Analysis

If MediSlot runs three backend instances behind a load balancer, each instance's in-memory `node-cache` becomes independent and serves inconsistent doctor availability, so it must be replaced with a shared **Redis** cache and coordinated invalidation. Because in-process `EventEmitter` events are local to one process and can be lost on a crash, reminder jobs should be published to a durable message queue such as **RabbitMQ** consumed by independent worker processes. To prevent concurrent double-booking race conditions across instances in the `findOne`-then-`create` flow, enforce a database partial unique index for non-cancelled bookings (`status: { $ne: "cancelled" }`) or an atomic reservation mechanism. Finally, keep all backend instances stateless using shared JWT signing configuration and externalized storage so any instance can serve any request.

*(Note: The single-instance implementation uses `node-cache` and `EventEmitter`; Redis, RabbitMQ, and partial unique indexes are proposed production scaling measures.)*

## Task 5 – Testing Evidence

- **Caching & Timing Verification:** **14 / 14 checks passed** (`X-Cache: MISS` → `HIT` parity, invalidation on `PATCH /doctors/:id`, `403` preserves cache, booking returns `201` in `20.46 ms` without waiting 2 seconds, duplicate `409` does not trigger booking).
- **Async Listener Log Ordering Verified:**
  ```text
  Listener count for appointment-booked: 1
  [2026-12-08T09:14:45.380Z] [REMINDER] start MS-TEST-ASYNC
  [2026-12-08T09:14:45.382Z] [POST] [/api/v1/appointments] [201] [18 ms]
  [2026-12-08T09:14:47.390Z] [REMINDER] done MS-TEST-ASYNC
  ```
- **Frontend Production Build (`npm run build`):** Passed (`DoctorPanel-CBvcCRup.js` remains lazy-loaded at `7.69 kB` | `2.36 kB` gzipped).
- **Postman Collection:** Extended [`MediSlot.postman_collection.json`](MediSlot.postman_collection.json) with folder **Task 5 – Caching and Events**.
- **Remaining Limitation:** Graphical Postman and Chrome DevTools screenshots were not captured automatically because Chrome remote debugging was not enabled; capture them manually into `screenshots/task5/` if required for the PDF report (`D25IT124_SetB_Report.pdf`).

---

## Additional Features – Visual Appointment Lifecycle & Interactive Status Tracking

- **Visual Appointment Lifecycle (`frontend/src/components/AppointmentTimeline.jsx`):**
  - Renders `Booked → Checked In → In Consultation → Completed` with Lucide icons (`CalendarCheck`, `ClipboardCheck`, `Stethoscope`, `CircleCheck`), completed checkmarks, current-stage pulse animation (respecting `prefers-reduced-motion`), and a separate `Cancelled` (`CircleX`) terminal branch from `Booked`.
  - Horizontal on desktop/tablet and vertical on compact mobile screens.
- **Appointment Details Modal (`frontend/src/components/AppointmentDetailsModal.jsx`):**
  - Accessible via **View Details** on `AppointmentCard` and `DoctorPanel`, displaying the expanded lifecycle timeline, server-recorded status history timestamps (handling legacy records without history gracefully), fee breakdown, and stage-specific patient instructions.
- **Persisted Status History (`backend/models/Appointment.js`, `backend/controllers/appointmentController.js`):**
  - Atomically records `{ status, timestamp, changedBy }` on booking, check-in, consultation start, completion, and cancellation using server-generated timestamps while stripping `changedBy` from patient-facing responses.
- **Doctor Kanban Workflow & Profile Ownership (`frontend/src/pages/DoctorPanel.jsx`, `GET /api/v1/appointments/doctor`):**
  - Lazy-loaded `DoctorPanel` with desktop 5-column Kanban and mobile tab workflow, contextual action buttons (`Check In`, `Start Consultation`, `Complete Consultation`, `View Details`), and backend profile-ownership enforcement (`403` if a doctor attempts to update another doctor's appointment).
- **Data-Driven Analytics & Booking Stepper (`AppointmentAnalytics.jsx`, `BookAppointmentPage.jsx`, `MyAppointmentsPage.jsx`):**
  - Real-data status distribution donut chart and in-person/video mode mix bars, 4-step interactive booking progress stepper, and lightweight manual + tab-focus + 30s visible-tab status synchronization.
- **Verification:** **11 / 11** Enhancement 1 API checks passed and `npm run build` passed (`DoctorPanel-BQBov_jN.js` lazy-loaded at `10.62 kB`).

---

## Phases 1–9 – Advanced Feature Expansion, Gemini AI & Production Readiness

### Implemented Capabilities
- **Phase 1 (Appointment Management):** Live slot availability (`GET /api/v1/doctors/:id/slots?date=YYYY-MM-DD`) with Available/Selected/Booked/Expired/Unavailable states, appointment rescheduling (`PATCH /api/v1/appointments/:id/reschedule`) preserving `appointmentNo` & fee, lazy-loaded monthly `AppointmentCalendar`, and doctor discovery filters.
- **Phase 2 (Real-Time & Notifications):** Authenticated Socket.IO (`backend/config/socket.js`, `SocketContext.jsx`), persistent `Notification` model & `NotificationBell`, live connection indicator (`connected` / `reconnecting` / `offline`), and `GET /api/v1/appointments/:id/waiting-room` virtual waiting room.
- **Phase 3 (Digital Pass & QR Check-In):** `pdfkit` + `qrcode` downloadable PDF pass (`GET /api/v1/appointments/:id/pass`) with opaque single-use SHA-256-hashed QR token, and doctor QR verification (`POST /api/v1/appointments/verify-qr`) with atomic check-in & replay prevention.
- **Phase 4 (Administration & Analytics):** Lazy-loaded `AdminPanel` (`/admin`), MongoDB aggregation analytics, doctor/patient/appointment management, CSV export with formula-injection protection, and audit logging (`SecurityEvent`).
- **Phase 5 (Account Security):** Optional TOTP MFA (`otplib`, AES-256-GCM encrypted secrets, SHA-256 one-time recovery codes, replay protection), `Session` registry with individual/bulk revocation, login activity history, and suspicious-login detection.
- **Phase 6 (Gemini AI):** Backend-only `@google/genai` integration (`/api/v1/ai/*`) with rate limiting, daily cap, prompt-injection & privacy controls, and graceful `"AI assistant is currently unavailable."` fallback when `GEMINI_API_KEY` is blank. See [`AI_INTEGRATION.md`](AI_INTEGRATION.md).
- **Phase 7 (DevSecOps):** `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, Swagger/OpenAPI at `/api/docs`, health check at `GET /api/v1/health`, and `node --test` unit tests (`backend/tests/medislot.test.js`).
- **Phase 8 (UI & PWA):** Light/Dark/System theme toggle, installable PWA (`manifest.json` + static-only `sw.js`), `SettingsPage` (`/settings`), `Ctrl+K` `CommandPalette`, and English/Hindi/Gujarati (`ThemeLanguageContext.jsx`) labels.

### Security & Verification Docs
- [`SECURITY.md`](SECURITY.md) · [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md) · [`AI_INTEGRATION.md`](AI_INTEGRATION.md)
