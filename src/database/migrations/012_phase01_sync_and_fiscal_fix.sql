-- Additive Phase 01 reconciliation: align company_settings.fiscal_start check with MM-DD validation
-- and ensure snapshot_manifest / offline_lease runtime permissions.
BEGIN;

ALTER TABLE inv.company_settings
  DROP CONSTRAINT IF EXISTS company_settings_fiscal_start_chk;

ALTER TABLE inv.company_settings
  ADD CONSTRAINT company_settings_fiscal_start_chk
  CHECK (fiscal_start ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT SELECT, INSERT, UPDATE ON inv.offline_lease TO inv_app;
    GRANT SELECT, INSERT ON inv.snapshot_manifest TO inv_app;
  END IF;
END $$;

COMMIT;
