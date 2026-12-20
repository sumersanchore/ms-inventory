# MS Inventory production readiness

The root npm package builds and starts locally. Release acceptance is in progress. Route compilation establishes reachability. Each phase still needs its recorded business, authorization, offline and recovery checks.

- **Architecture and runtime.** One npm manifest and lockfile, one Next.js standalone build and one production application port. Liveness and the PWA worker respond on port 3000. Readiness is successful in a disposable PostgreSQL fixture and reports unavailable against the current local environment configuration.
- **Database.** Fresh PostgreSQL integration checks enforce runtime tenant scope and reconcile balances and cost for the tested movement sequence. Production migration compatibility and backup restore need a separate rehearsal.
- **Identity and offline.** Local owner verification and sign-in work through the database broker. Staff MFA, live email and recovery delivery, approved device unlock and full offline recovery remain open. The A06 fixture verified snapshot enrollment, encrypted pending work and reconnect replay.
- **Release checks.** Docker and Compose execution, external payment and scanning integrations, performance benchmarks and phase sign-off remain open.

[Current evidence and release limits](handoffs/phase-01.md)
