# Verify the reference components

## Database

Use a **new disposable PostgreSQL 17+ database**. The example assumes a local server with the client tools installed and a fixture account allowed to create schemas. Run from the extracted kit root. Use a unique test database name. Neither migration is a production upgrade script.

```sh
createdb inventory_kit_test
psql -X -v ON_ERROR_STOP=1 -d inventory_kit_test -f postgres/001_core.sql
psql -X -v ON_ERROR_STOP=1 -d inventory_kit_test -f postgres/002_quick.sql
psql -X -v ON_ERROR_STOP=1 -d inventory_kit_test -f verification/smoke.sql
```

The last file inserts temporary fixtures, checks a replay and shortage, checks deferred constraints and ends with ROLLBACK. A normal rollback is expected. The database keeps the schema. Avoid applying migrations twice. Use your own migration registry to track versions and checksums.

[Reconciliation SQL](reconcile.sql) runs inside an explicit tenant transaction after creating realistic fixtures. Use a non-owner test login with the required schema, function and read grants. Set a legitimate test tenant before running the file. Using psql from the extracted root, substitute a tenant UUID with data in this database.

```sql
BEGIN;
SELECT set_config('app.company_id','<tenant UUID>',true);
SELECT count(*) FROM inv.movement;
\i verification/reconcile.sql
ROLLBACK;
```

Verify the movement count is positive in that scope. Both reconciliation queries should return no discrepant rows. Separately test role isolation using the deployment role and a different company. Privileged smoke-test execution cannot establish that application permissions are correct.

## Browser module

The browser test uses the local offline module, ephemeral localhost server, test key, simulated transport and a disposable browser session. Install Playwright in a development workspace and run this script with module resolution from that workspace. For example, run the following in a scratch copy of the kit using a supported Node LTS release.

```sh
npm install --no-save playwright
npx playwright install chromium
node verification/outbox-check.cjs
```

Use CHROMIUM_PATH to select a system Chromium binary if necessary. Expected output is a paused request, sent IDs a, b, c and row states applied, applied, conflict, pending. This covers encrypted storage and replay dependencies only. It does not establish cold offline launch or real HTTP delivery.

## Check the archive contents

From an unchanged extracted kit folder run `sha256sum -c SHA256SUMS.txt` on Linux or `shasum -a 256 -c SHA256SUMS.txt` on macOS. The manifest checks integrity after download. Record actual implementation results in a separate copy of [the acceptance checklist](ACCEPTANCE.csv).
