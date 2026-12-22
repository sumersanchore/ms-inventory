# Phase 01 handoff | 20 December 2026

**22 December 2026 testing update:** Local and hosted registration now create an owner session and open A03 setup without OTP or Resend. Migration 014 adds a restricted direct registration broker and permits previously pending owners to finish registration after password sign-in. The OTP UI and verification routes were removed. This bypass of mailbox ownership is recorded in DECISIONS.md. Targeted Vitest (7 tests), TypeScript and lint passed. The disposable PostgreSQL test could not start: embedded-postgres failed in Node 22.11.0 with `uv_os_get_passwd` `ENOMEM`. Browser and database integration checks remain pending. Phase 01 status and sign-off are unchanged.

**In Progress.** The root npm application is verified locally. Phase 00 and Phase 01 release signatures remain pending. No release commit or image digest was issued.

| Record | Evidence |
|---|---|
| Phase and prerequisite | Phase 00 tooling was consolidated into the root npm package. The earlier [Phase 00 handoff](phase-00.md) remains historical evidence. |
| Screen IDs and wire routes | A01 register and verify, A02 session and recovery, A03 company creation, A04 checklist, A05 Home, A06 Quick entry. The login alias redirects to A02. Identity, readiness, device enrollment and revocation, sync and posting are in /api/v1. Quick entry and replay share quick.v1. |
| Migrations and grants | Applied the full current 001–011 migration chain and verified idempotent migration status on disposable PostgreSQL 17.12. Checked forced RLS on tenant tables. Migration 010 gates identity behind broker functions and revokes broad staff-plane access from the owner runtime role. The existing SQL files 001–009 were preserved. |
| Browser storage | Verified a cold navigation to the fallback without a baseline and checked API, owner and staff cache exclusion. Legacy plaintext queues remain on their originating browsers with automatic reads and replay disabled. Encrypted IndexedDB primitives stay covered by unit tests. An enrolled browser verified the snapshot, captured an A06 entry in encrypted IndexedDB and confirmed it after reconnect. Approved cold unlock and recovery, old payload upgrades, and large snapshot coverage remain open. |
| Confirmed totals | Fixture receipt posts 1 kg at INR 60/kg once. Replay returns its original document and number. One of two concurrent 1 kg issues applies and one conflicts. Two movement rows remain, leaving 0 kg and INR 0 carrying value. Both reconciliation queries returned zero discrepancy rows. |
| Isolation and devices | Two companies and two enrolled devices under inv_app. Checked separate warehouse data, foreign-device denial, receipt isolation, revocation denial and unscoped database reads. Checklist skip persisted and a repeated stale version returned 409. Retrying company setup with the same ID returned the original company and warehouse. |
| Browser and width checks | Chromium on Windows exercised production startup, public and staff entry, login, Home, Receive purchase navigation, static fallback and the mobile navigation hit target. Layout checks ran at 1440, 1024 and 360 px. |
| Simulations and limits | Registration email uses a loopback-only preview. Database, HTTP, tenant sessions, devices, ledger and stock reconciliation use real runtime code and disposable PostgreSQL. Live identity delivery, staff MFA and encrypted vault provisioning need implementation and independent verification. |
| Rollback | Keep business databases, migration metadata and browser data. Restore a compatible standalone build alongside its matching assets. Before production rollout, validate legacy history and PostgreSQL restore on a disposable copy. |
| Outstanding checks | Engineering owns provisioning crash injection, old vault recovery and expired lease coverage in 01. Product and Security own identity provider and device-unlock approval in 01. Ops owns Docker image validation and backup/restore by 11. Tax and financial acceptance stay with their owning phases. |
| Release decision | Local verification evidence only. Phase 01 is unsigned and the remaining workflow scenarios require their phase reviews. |

The [acceptance copy](phase-01-acceptance.csv) retains the original scenario IDs. The local environment on port 3000 returned HTTP 200 from liveness and HTTP 503 from readiness with its existing configuration. Readiness returned HTTP 200 inside the disposable browser fixture.

The clean npm lockfile install succeeded. The kit audit matched 27 file digests, 78 screen IDs and 62 acceptance rows. The separate Chromium reference outbox check passed with simulated delivery. It exercised a paused connection, ordered dependencies and a retained pending command.

## Hosted registration follow-up

A01 registration and resend now support Resend. The hosted API excludes preview codes, and the browser authenticates with the submitted password before verification. Existing PostgreSQL brokers, grants and migrations are compatible. Revert to the prior compatible application build if needed. Owners whose email arrives after an ambiguous commit can retry registration or sign in and request another code. Hosted recovery remains open.

Lint, browser boundaries, type checks, the standalone build, two disposable PostgreSQL tests and the registration and offline sync Chromium tests passed. Provider requests and failures were simulated in Vitest. The live Vercel readiness endpoint reported `database: down` before redeployment. Ops owns restoring PostgreSQL connectivity and configuring a verified sender and sending key. Engineering owns exercising delivery, verification and resend with controlled mailboxes after deployment. No live test accounts were created and phase sign-off remains pending.

Development mode and production mode both served liveness on port 3000. A separate disposable development database verified db:setup, its idempotent repeat, db:status with zero pending or drifted migrations, and db:seed. The Chromium catalog fixture confirmed 1,480 kg and INR 88,800 for the opening import, with identical document IDs on replay.
