# Security & High-Availability Architecture — MediCare Companion

## 1. Multi-Edge Zero-Crash Scaling
- **Frontend Delivery:** Hosted on GitHub Pages backed by **Fastly's Global Multi-Edge CDN**, serving static assets from redundant edge servers worldwide with HTTP/2 and offline **Service Worker (`public/sw.js`)** caching.
- **Zero Single-Server Bottleneck:** All patient schedules, voice alarms, and sheet counters execute locally on each user's device. Thousands of concurrent users can run MediCare Companion simultaneously with isolated local data and zero server overload.
- **Crash-Proof UI Recovery:** Wrapped in a global React `ErrorBoundary` (`src/components/ErrorBoundary.tsx`) with strict `localStorage` runtime schema validation (`src/utils/security.ts`) so corrupted state never crashes the app.

## 2. Frontend Security Controls
- **Strict Content Security Policy (CSP)** in `index.html`: blocks inline script execution, external unauthorized scripts, `object-src`, and untrusted image/script injections.
- **Input Sanitization:** All user-entered names, phone numbers, medicine details, and notes are sanitized and length-bounded (`sanitizeText`).
- **Safe Image Uploads:** Camera/gallery uploads strictly allow only raster JPG/PNG/WebP images (`<= 6 MB`), compressed client-side, rejecting SVG scripts and dangerous URIs (`isSafeImageUrl`).
- **Zero Hardcoded Secrets:** No private API keys, passwords, or tokens are committed to this public repository.

## 3. Multi-Server Hardened Alert Gateway (`server/alert-gateway.mjs`)
For teams enabling automated background server-side SMS & WhatsApp delivery across multiple regions:
- Deploy `server/alert-gateway.mjs` to 2+ independent server regions (e.g. `primary-in-1` and `backup-sg-2`).
- Configure strong 256-bit keys (`openssl rand -hex 32`) in each server's private `.env` (see `server/.env.example`), never in Git.
- Enforces:
  - Constant-time API key verification (`crypto.timingSafeEqual`) with dual-key zero-downtime rotation
  - Optional HMAC-SHA256 request signing + 5-minute replay protection
  - Per-IP sliding-window rate limiting
  - Strict CORS allowlist, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`
  - `/health` endpoint for load-balancer auto-failover and automatic client failover (`src/utils/multiServerClient.ts`)
