# Security Audit Report — MediSlot

## 1. Secret Scanning & `.env` Hygiene
- `git check-ignore -v backend/.env frontend/.env` confirmed both files are ignored by `.gitignore`.
- `git ls-files -- backend/.env frontend/.env` returned zero tracked files.
- `frontend/src/` and `frontend/dist/` contain zero references to `GEMINI_API_KEY` or `JWT_SECRET`.

## 2. Dependency Vulnerability Scan (`npm audit`)
Executed on `2026-12-08`:
- **Backend (`backend/package-lock.json`):** `7` total (`0` info, `0` low, `5` moderate, `1` high, `1` critical).
- **Frontend (`frontend/package-lock.json`):** `3` total (`0` info, `0` low, `0` moderate, `3` high, `0` critical).

*(No blind breaking upgrades were forced; review transitive advisories in CI via `.github/workflows/ci.yml`.)*

## 3. Verified Security Controls
- **JWT & Session Revocation:** Tested invalid/expired tokens (`401`) and Socket.IO handshake rejection for unauthenticated connections.
- **Role & Ownership Enforcement:** Verified patients receive `403` on `/admin/*` and `/appointments/doctor`, and non-owners cannot cancel/reschedule other patients' appointments (`403`).
- **QR Replay Prevention:** Verified single-use atomic consumption (`200` on first scan, `400` on replay).
- **Unit Tests:** `node --test backend/tests/medislot.test.js` passed `5 / 5` (3-round salting, AES-256-GCM encryption, IP masking, date validation, AI key guard).
