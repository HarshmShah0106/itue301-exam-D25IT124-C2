# Gemini AI Integration — MediSlot

## Architecture
`React (AiAssistantDrawer / AdminPanel) → Express API (/api/v1/ai/*) → geminiService.js → @google/genai (Gemini API)`

The React frontend never calls Gemini directly and never has access to `GEMINI_API_KEY`.

## Backend-Only API Key & Environment Configuration
Configure inside `backend/.env` (excluded from Git and Docker images):
```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
AI_ENABLED=true
```
To disable AI completely, set `AI_ENABLED=false` or leave `GEMINI_API_KEY` blank. MediSlot continues operating normally and returns `"AI assistant is currently unavailable."`.

## Supported AI Features
1. **Booking & Navigation Assistant (`POST /api/v1/ai/assistant`):** Helps patients browse public doctors, fees, and appointment workflows alongside deterministic MongoDB doctor results.
2. **Admin Analytics & Security Insights (`POST /api/v1/ai/admin-insights`):** Summarizes de-identified aggregate statistics for administrators, labelled as advisory AI-generated insights.

## Data Privacy Controls
MediSlot **never** sends patient names, emails, phone numbers, medical histories, symptoms, passwords, JWTs, MFA secrets, recovery codes, IP addresses, or identifiable appointment records to Gemini. Only the public doctor catalog and de-identified aggregate counts are transmitted.

## Prompt Injection Defenses, Rate Limits & Cost Controls
- **Rate Limiting:** `aiRateLimiter` restricts AI endpoints to `20` requests per 15-minute window.
- **Input/Output Bounds:** User prompts are capped at `400` characters; Gemini responses are capped (`maxOutputTokens: 280–320`) with a `12s` timeout and a `200` requests/day usage cap.
- **Execution Boundary:** Gemini has zero database, filesystem, or shell access; all booking/cancellation/status actions require explicit user confirmation through validated REST endpoints.
- **Safe Rendering:** Assistant messages render as plain text (no arbitrary HTML injection).
