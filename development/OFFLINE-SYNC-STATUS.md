# Offline and synchronization

The standalone npm build includes the static offline shell and allowlisted service worker. The server supports explicit device enrollment, scoped leases, revocation, generation checks and replay receipts. Chromium verified snapshot enrollment, encrypted local A06 capture and reconnect replay. Cold authenticated launch, approved unlock policy and complete snapshot coverage need further review. Legacy plaintext data is no longer read or replayed by the app and was left on the original browser.


## Phase 00 evidence - 20 December 2026

Static shell, allowlisted service worker, encrypted IndexedDB primitives, queue interfaces and Web Locks are implemented in the foundation. Offline navigation and cache exclusion passed in Chromium. Enrollment, secure unlock, snapshots, HTTP replay and business reconciliation are still Not Started. See the [handoff](handoffs/phase-00.md).


Screen-specific offline modes remain **Not Started**. [offline.mjs](../dev-docs/offline/offline.mjs) demonstrates encrypted IndexedDB commands and replies, local sequence, retry timing, dependencies and a Web Lock around drain. It expects a supplied key and transport. It lacks the complete shell, identity, replica, recovery and conflict UI. See [screen modes](SCREEN-STATUS.md) and [resilience cases](TESTING-STATUS.md).

| Mode | Count | Allowed while disconnected |
|---|---:|---|
| Online | 38 | Explain connectivity requirement. Never enqueue credentials, official invoices, plan changes or staff actions |
| Cached | 12 | Show confirmed scoped results with cutoff and coverage. Recall, replenishment drafts and new exports require connectivity |
| Queue | 20 | Save immutable supported intent. A06 delegates by purpose. Offline Sell now proposes dispatch only with invoice draft |
| Evidence | 4 | I06, F01, F02 and T04 retain encrypted proof. Stage and scan files, compare live values and require online approval |
| Mixed | 3 | I07 observations under existing cutoff, W05 measured capture, T03 usable or damaged check-in only. Close, cost and loss require live confirmation |
| Local | 1 | I10 renders approved templates and known codes. New codes and template changes stay online |

## Delivery and verification

| Phase | Capability and proof | Status |
|---|---|---|
| 01 | Enrollment, private vault, static shell, cold launch, scoped snapshot, sync centre, revoked and expired lease denial | Not Started |
| 02 | Provisional item and party UUIDs, explicit relink after duplicate, encrypted attachments and quota handling | Not Started |
| 03 | Full pump against real inventory, interrupted commit, dependency repair, two tabs and two devices, counts and scanning | Not Started |
| 04–05 | Supplier → PO → GRN → inspection, order → pack → dispatch, stale terms and expiry conflicts, online billing | Not Started |
| 06 | Evidence retained when amounts change elsewhere, no automatic settlement or refund | Not Started |
| 07–08 | Closed runs, output gates, partial vendor returns, custody collisions and damage holds | Not Started |
| 09 | Query fingerprint, scope, cutoff, generation and revision on cached reports. No pending amounts in official results | Not Started |
| 10–11 | Upgrade, access transfer, billing pause, encrypted recovery, restore and D01–D12 on supported real devices | Not Started |

## Device lifecycle

1. Enroll online after fresh authentication and consent on a trusted device. Request persistence and capacity for two snapshots plus pending files. Verify browser capabilities. Isolate by origin, company, actor, device and epoch. Use a random AES-GCM data key, fresh nonce per record and authenticated vault and record identity. Keep a reviewed device-bound wrapped key and non-extractable unlocked key in memory. No plaintext business indexes or localStorage secrets.
2. Verify signed scope and lease, idle-lock and require online verification on suspicious clock rollback. Evaluate WebAuthn PRF with approved wrapping. If secure unlock is unavailable, require online unlock and disclose cold-start limitations. No shared-device enrollment. Disconnected revocation takes effect on contact or lease expiry.
3. Precache allowlisted static shell, client route map, lazy chunks, fonts, scanner fallback and generic /offline. Resolve routes locally without live server rendering. Never cache authenticated HTML, API, staff or private PDFs in Cache Storage. Retain previous shell during upgrades, defer activation during writes and migrate stores transactionally.
4. Fetch a scoped repeatable-read baseline and revision H together. Verify immutable part digests, load inactive replica slot and atomically switch cursor and slot after read-back. Keep encrypted drafts, outbox, attachments and audit outside slots. Only show Ready offline after shell and data validation. Missing coverage means Not downloaded.
5. Save immutable UUID, type, dependencies, client entity UUID, versions and decimal strings. Show Saved on device and a temporary reference only after durable local commit. Fail visibly on quota or persistence failure. Preserve prior work. Show confirmed on-hand, reservations, pending delta and projected availability separately. Exclude blocked effects. Require explicit dependency before spending pending receipts.

## Reconnect and recovery

- Run on startup, focus, reconnect, successful health check, foreground timer and Sync now. Connectivity hints are insufficient. Closed browsers may require reopening. Hold a per-vault Web Lock over the entire cycle, separate from the sample mutex. Broadcast updates. Disable submission without locking until a fenced IndexedDB lease fallback is tested.
- Authenticate → hello → reconcile receipts and pull or refresh baseline → send due parents before children → pull contiguous revisions → update badge. Reject cycles and surface missing parents. Keep sending rows durably pending through crashes. Server verifies dependencies independently. Treat each result separately.
- Resolve ambiguous IDs at the same read horizon before rebasing. Keep applied overlays until the matching revision arrives. Commit replica changes, tombstones, receipt states and cursor together, remove each overlay once and retain acknowledgements needed by children. Lost reply means lookup or identical replay, never a fresh attempt ID.
- Network, 408, 429 and 5xx retry unchanged with capped jitter and Retry-After. On 401/403 pause, lock on access loss and reauthorize the same identity. On 410 refresh snapshot. On 426 pause for compatible upgrade. On generation mismatch freeze replay for reviewed reconciliation. Preserve pending work throughout.
- Conflict or rejection stops automatic retry and blocks children. Compare original and current values, preserve evidence, correct under a new ID and explicitly relink children. Cancel only definitely unsent work without unresolved dependents and record reason. Applied work requires linked correction. Reconcile physical discrepancies by count or approved adjustment.
- On logout offer sync, lock or explicitly confirmed wipe with pending count. On revocation deny access and purge downloaded replicas on contact while quarantining unsent encrypted work for authorized recovery. Never transfer queues automatically to a successor. Define and test encrypted pending export and recovery before pilot. Browser clearing, lost keys and device failure can destroy device-only work.
