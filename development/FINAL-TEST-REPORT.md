# Final API, Offline, UI/UX, and Test Report

This earlier audit is retained for provenance. The [current root npm handoff](handoffs/phase-01.md) records the locally reproduced checks, current security gates and release limits.

## API Coverage
40 Route Handlers under `src/app/api/v1/` cover health/readiness, auth/registration/verification/password reset, onboarding/checklist/dashboard, global search, bootstrap metadata, devices, sync (`hello`, `push`, `pull`, `receipts/[id]`), masters (`locations`, `units`, `taxonomy`, `items`, `parties`, `price-lists`, `employees`), imports, openings, stock (`stock`, `ledger`, `movements`), counts, trace/recalls, replenishment, labels, purchases, sales, finance, production, jobwork, tools, reports/CSV exports, settings/support/grants, and isolated `/api/v1/staff`.

## Offline & PWA Status
- **Service Worker:** `public/sw.js` generated cleanly by `scripts/build-sw.mjs --production` (`version=b6d81eede385, assets=108`).
- **Static fallback:** `/offline` returns `HTTP 200`.
- **Encrypted outbox:** `src/offline/outbox.ts` verified with Vitest (`2/2` tests passed via `fake-indexeddb`).
- **Sync Centre:** Slide-over drawer wired into `TopNavbar` with pending/conflict/failed counts, Web Locks sync serialization, online/offline detection, retry, and manual Sync Now.
- **Follow-up before live pilot:** Replace the UI queue's `localStorage` fallback with full WebAuthn PRF-wrapped encrypted IndexedDB storage.

## UI/UX System
- Design tokens: `#0859B6` primary, `#14263D` sidebar (224px → 64px collapsed), `#F5F7FA` canvas, `#FFFFFF` surface, `#172B40` text, `#11664D` success, `#A15C05` warning, `#A12222` danger, Inter font, 6px radius, 60px top header, tabular numerals, mobile bottom navigation (`Home`, `Items`, `Scan`, `More`).
- Visual automated screenshots pending `npx playwright install chromium`.

## Test Results Summary

| Check | Result |
|---|---|
| `npm run check:boundaries` | PASS (`Browser import boundaries verified.`) |
| `npm run typecheck` | PASS (`exit 0`, all 78 screens + SW) |
| `npm test` (Vitest) | PASS (`8 files, 27 tests`, `800ms`) |
| Live PG 17.12 RLS & Ledger Suite (`inv_app`) | PASS (`8/8 checks`, `reconcile.sql` 0 variances) |
| `npm run build` | PASS (`exit 0`, 78 screens + 40 APIs + SW) |
| Public HTTP smoke (`/`, `A01`, `A02`, `/offline`, `/staff`, `/api/v1/health`) | PASS (`HTTP 200`) |
| Unauth guard (`/api/v1/dashboard`) | PASS (`HTTP 401`) |
| Playwright Chromium E2E screenshots | PENDING (`chromium` binary not installed) |
| Docker image build | PENDING (`docker` CLI not installed) |
