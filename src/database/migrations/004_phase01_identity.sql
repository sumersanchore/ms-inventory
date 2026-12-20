BEGIN;

ALTER TABLE inv.principal
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS password_hash text,
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS principal_email_ci
  ON inv.principal (lower(btrim(email))) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS inv.principal_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES inv.principal(id) ON DELETE CASCADE,
  secret_hash text NOT NULL UNIQUE,
  user_agent text,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  rotated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS principal_session_active
  ON inv.principal_session (principal_id, expires_at DESC) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS inv.email_verification (
  principal_id uuid PRIMARY KEY REFERENCES inv.principal(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inv.password_reset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES inv.principal(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inv.auth_rate_limit (
  key text PRIMARY KEY,
  attempts int NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now(),
  blocked_until timestamptz
);

CREATE TABLE IF NOT EXISTS inv.company_settings (
  company_id uuid PRIMARY KEY REFERENCES inv.company(id) ON DELETE CASCADE,
  trade_name text,
  industry text,
  address text,
  state_code text,
  pin_code text,
  phone text,
  email text,
  tax_status text NOT NULL DEFAULT 'unregistered' CHECK (tax_status IN ('unregistered', 'registered', 'composition')),
  gstin text,
  fiscal_start text NOT NULL DEFAULT '04-01',
  enabled_modules jsonb NOT NULL DEFAULT '["production","job_work","tools"]'::jsonb,
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb,
  preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  version bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE inv.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE inv.company_settings FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS scope ON inv.company_settings;
CREATE POLICY scope ON inv.company_settings
  USING (company_id = inv.tenant()) WITH CHECK (company_id = inv.tenant());

CREATE TABLE IF NOT EXISTS inv.onboarding_submission (
  principal_id uuid NOT NULL REFERENCES inv.principal(id),
  setup_id uuid NOT NULL,
  company_id uuid NOT NULL,
  warehouse_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (principal_id, setup_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS company_one_owner_active
  ON inv.company (owner_id);

ALTER TABLE inv.device
  ADD COLUMN IF NOT EXISTS lease_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS consent_at timestamptz,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS capabilities jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Narrow SECURITY DEFINER lookup so non-owner inv_app can resolve the authenticated
-- owner's company_id before setting app.company_id without bypassing RLS elsewhere.
CREATE OR REPLACE FUNCTION inv.resolve_owner_company(p_owner_id uuid)
RETURNS TABLE(company_id uuid, legal_name text, access_epoch bigint, write_enabled boolean)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, inv
AS $$
  SELECT id, legal_name, access_epoch, write_enabled
  FROM inv.company
  WHERE owner_id = p_owner_id
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION inv.resolve_owner_company(uuid) FROM PUBLIC;

-- Helper to resolve principal email lookup stays direct on inv.principal (no RLS).
-- Ensure inv_app grants cover Phase 01 tables if role exists.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT SELECT, INSERT, UPDATE ON
      inv.principal,
      inv.principal_session,
      inv.email_verification,
      inv.password_reset,
      inv.auth_rate_limit,
      inv.company_settings,
      inv.onboarding_submission
    TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.resolve_owner_company(uuid) TO inv_app;
  END IF;
END $$;

COMMIT;
