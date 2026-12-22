# Decisions and open risks

- **22 December 2026, A01 local testing:** On a loopback origin outside Vercel, the existing identity preview guard permits direct registration without Resend. The registration transaction creates the owner, confirms its generated verification code through the restricted database broker, and creates a session before returning. The browser opens A03 setup immediately. Hosted registration continues to require delivered verification. This local testing exception conflicts with the normal A01 email verification requirement and needs review before live use. No schema change is needed.

- A01 hosted registration and verification resend use the Resend HTTPS API. Keep verification mandatory before company setup. Store only the code hash in PostgreSQL and roll back issuance if delivery cannot be confirmed by the provider. The provider request has a four-second deadline to bound transaction time. If the provider accepts the message but the application cannot commit issuance, the owner can retry registration or use resend. Engineering owns verification of provider outage and ambiguous delivery behavior on the release candidate. Ops owns the sender domain, Vercel settings and remote PostgreSQL connectivity.

- Continue implementation in phase order after technical checks. Keep human release approval separate and pending until it is given. This reconciles the owner's request for automatic continuation with the repository's signed release handoff.
- Keep the existing local identity preview for A01 verification and resend. Live credentials and provider selection remain open. Migration 013 adds a restricted resend broker and preserves previously recorded migrations.

## UI design system override — 20 December 2026

- The owner requested a global UI/UX redesign replacing the earlier Inter / dark-sidebar / 6px-radius tokens with Plus Jakarta Sans Variable (`font-display: swap`, bundled offline via `@fontsource-variable/plus-jakarta-sans`), responsive CSS `clamp()` typography (`-0.04em` heading tracking, `1.65` body line height), palette `#0057A8` / `#005097` / `#0F172A` / `#1E293B` / `#64748B` / `#F1F5F9` / `#FFFFFF` / `#F8FAFC` / `#E2E8F0` / `#D32F2F` / `#B71C1C` / `#023969`, clean white floating collapsible sidebar with pinned bottom user profile, `72px` header with breadcrumbs, rounded main content container (`24–28px` radius), `16–18px` cards, and `12px` / `44–46px` buttons and controls. All routes, screen IDs, APIs, database rules, authorization, and offline sync behavior remain preserved.

## Architecture override and review decisions ? 20 December 2026

- The latest architecture request supersedes the workspace layout in the reference kit. The active release uses one root npm package, one lockfile and one Next.js standalone build. Prior Phase 00 evidence and the original kit remain reference material.
- SQL files 001?009 retain their contents. The two files prefixed 005 have unique registry keys 005 and 005.1. An installation that recorded the exact original masters name and checksum under 005 can move that registry entry under the migration advisory lock before applying the missing identity security SQL. Migration 010 restores the broker boundary and removes owner-runtime staff access. Migration 011 contains catalog changes from concurrent work and has fresh-database evidence only.
- Local identity previews require loopback, and production mode requires explicit preview opt-in. No live identity delivery provider is configured. Staff draft sign-in accepted the shape of an MFA code without validating the factor, so its session issuance is unavailable pending an isolated MFA integration.
- The legacy client queued and cached tenant data in plaintext storage. Existing local entries stay on their originating browser. New writes and automatic replay through that path are paused pending device-bound vault unlock, verified snapshots and recovery design. The server checks enrolled device, lease, tenant, stream generation and dependencies for sync push.

Planning baseline dated 20 December 2026. Record future changes with date, affected IDs, rationale, compatibility impact and evidence.

## Resolved for planning

| Issue | Working decision |
|---|---|
| Kit starts at 01 and ends at 10 | The attached brief adds 00 for tooling and 11 for final assurance. Keep all ten original screen groups. Keep deployment and recovery checks in 01 and 10 even though 11 repeats release tests |
| Product pilot priorities and engineering first slice differ from numbered order | Follow numbered files. Start common postings with M12, then the quick slice in 03. Hide unavailable modules. A06 retains drafts until target delivery. Complete I09 → P01 in 04 and trade settlement in 06 |
| Old docs and evidence paths | Read dev-docs in place. Keep progress in development and phase evidence in development/handoffs. Never edit original sources |
| Quick entry versus regulated trade | quick.v1 serves only eligible non-trade I03/I04 actions. P02 handles supplier stock. S06 Sell now is atomic online. Offline capture proposes S05 and holds an invoice draft for live review |
| Broad offline language versus individual actions | Use the numbered screen mode and stricter access, stock and financial rule. Cached reads grant no mutation rights. Evidence never auto-posts. Quarantine pending work during revocation or transfer |
| One administrator and multiple devices | One current company owner, one subscription per company, multiple device enrollments. Do not infer global owner uniqueness across all companies without product approval. No employee logins |
| Multi-warehouse versus two-warehouse pilot | Support multiple warehouses in schema. Make pilot allowances configurable. Treat company-owned inspection hold as valued but unavailable. Separate non-owned goods |
| Settings arrive after their consumers | Introduce safe defaults, session and entitlement checks in 01, tax versions when trade starts, numbering before invoicing and later settings editors in 10. Avoid duplicate migrations |
| Operational money versus accounting | Preserve AR/AP, advances, credits and reversals separately from SaaS billing. No statutory general ledger. Cost in server posting order, keep business date and capture time for reporting |

## Decisions still needed

| Due | Owner | Risk and decision required |
|---|---|---|
| 00 | Engineering | Pin supported toolchain, verify native or container database path, CI host and secret injection. Shell defaults cannot establish reproducibility |
| 01 | Product and security | Select identity, verification email, device-bound unlock and recovery methods. Approve supported browsers, offline scope, lease and revocation policy. Proposed lease 30 days, pull window 90 days. Support current and previous command readers through the offline horizon |
| 02 | Operations | Approve storage, upload scanning and recovery for evidence. Agree import duplicate policy, opening cutoff and owner reconciliation. Avoid live postings until sign-off |
| 04–05 | Product and tax reviewer | Confirm ownership on receipt, fiscal start, rounding and document rules. Review GST, credit notes, job-work challans, e-invoice and e-way requirements before regulated use |
| 07–08 | Factory lead | Approve cost allocation, scrap value, loss authorization, equivalent-unit factors and service release criteria |
| 10 | Commercial owner | Validate provider and pilot assumptions of ₹499 monthly or ₹4,999 annually plus tax, 14 trial days and seven paid-grace days. Test expiry separately from paid renewal failure |
| 10 | Product and operations | Confirm two warehouses, 10,000 active SKUs, 2 GB and 5,000 monthly posted movement documents. Count once per document, exempt reversals and safety corrections. Warn at 80% and 100% and flag pilot excess without blocking movement |
| Before live use | Security and operations | Approve retention, deletion and legal holds, backup access and proposed 15-minute RPO and four-hour RTO. Require restore proof, encrypted pending recovery and reviewed support access |

Provider selection, commercial values and recovery targets are proposals. Record approval before treating them as production commitments.
