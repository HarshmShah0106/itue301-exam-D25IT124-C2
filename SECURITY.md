# Security Policy — MediSlot

## Authentication & Password Storage
- Passwords are processed through **3 independent cryptographic salting rounds** (16-byte random salts + HMAC-SHA256) followed by **10-round `bcrypt`** hashing (`backend/utils/passwordHash.js`), stored with `select: false` on `User`.
- Authentication issues **1-hour HS256 JWTs** with a unique `jti` tracked in the `Session` collection, enabling immediate server-side session revocation across both REST APIs and Socket.IO handshakes.
- Optional **TOTP Multi-Factor Authentication** (`otplib`) encrypts secrets at rest with **AES-256-GCM** (`backend/utils/cryptoUtils.js`), stores one-time recovery codes as SHA-256 hashes, prevents TOTP time-step replay, and requires password reauthentication before enabling or disabling.

## Secret & API Key Management
- `.env` files, private keys (`*.pem`, `*.key`), and `logs/` are excluded in root and backend `.gitignore` and `.dockerignore`.
- `GEMINI_API_KEY` is stored strictly server-side in `backend/.env` and never prefixed with `VITE_`, bundled into `frontend/dist/`, logged, or committed to Git.

## Authorization & Input Hardening
- Role-based access control (`authGuard` + `authorize(...)`) and resource-ownership checks are enforced on the server for every protected endpoint and Socket.IO room.
- Auth and AI routes enforce `express-rate-limit`.
- Admin CSV exports apply formula-injection neutralization (`'`).
- QR check-in tokens are opaque 24-byte random values stored as SHA-256 hashes, verified with `crypto.timingSafeEqual`, and consumed atomically.
