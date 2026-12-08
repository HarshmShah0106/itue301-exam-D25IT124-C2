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
