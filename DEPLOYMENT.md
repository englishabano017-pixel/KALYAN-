# BIG BOSS — Deployment & Setup Guide

## 1. Initial Administrator Access
1. Open the website and scroll to the footer to click **Private Access** (or visit `/admin` directly).
2. Verify your owner Google account (`mohinkhan59127@gmail.com`).
3. On first run (when `ADMIN_PASSWORD` is unset in server secrets), create your private administrator password on the setup screen. It is salted and hashed on the server with `scrypt`, and the first-run setup locks immediately after completion.
4. Before sharing broadly, you may also set `ADMIN_PASSWORD` in your host's environment secrets panel to enforce a server-level override.

## 2. Cloud Database & Real-Time Publishing
- Published website state lives centrally in Cloud Firestore (`published_site/current`), synced live to all visitors across devices via `onSnapshot` and pushed immediately via the server SSE broadcast stream (`/api/live-stream`).
- Draft edits are saved privately in `draft_site/current`.
- Every global publish creates an immutable restore point in `published_versions/`.

## 3. Environment Variables
Set these strictly in your server hosting environment (never in public frontend code):
- `ADMIN_PASSWORD` — Optional server-side administrator password override.
- `PORT` — HTTP server port (defaults to `3000`).
- `APP_URL` — Public HTTPS domain URL.

## 4. Quality & Verification Checklist
- Confirm homepage displays `MOHIN`, `INDIA`, `AMERICA`, `ENGLAND` with 12 positions each (48 total).
- Verify mandatory section order in every box: `SINGLE` (1–9), `DOUBLE` (1–99), `TRIPLE` (1–999).
- Sign in to `/admin`, edit numbers/content/theme, save a draft, and press **Publish** to verify cross-device updates.
- Confirm incorrect passwords are rejected and rate-limited after 5 failed attempts.
- Test the floating WhatsApp button (`https://wa.me/919729259127`).
- Confirm Version History restores prior editions cleanly.
