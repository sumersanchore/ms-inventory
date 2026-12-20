-- Phase 01 corrective additive security, RLS, grants, lease, snapshot, and auth-broker functions.

ALTER TABLE inv.principal
  ADD COLUMN IF NOT EXISTS owner_name text;

ALTER TABLE inv.company_settings
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS pin text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_settings_tax_status_chk'
      AND conrelid = 'inv.company_settings'::regclass
  ) THEN
    ALTER TABLE inv.company_settings
      ADD CONSTRAINT company_settings_tax_status_chk
      CHECK (tax_status IN ('unregistered', 'registered'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_settings_fiscal_start_chk'
      AND conrelid = 'inv.company_settings'::regclass
  ) THEN
    ALTER TABLE inv.company_settings
      ADD CONSTRAINT company_settings_fiscal_start_chk
      CHECK (fiscal_start ~ '^(0[1-9]|[12][0-9]|3[01])-(0[1-9]|1[0-2])$');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'company_settings_pin_chk'
      AND conrelid = 'inv.company_settings'::regclass
  ) THEN
    ALTER TABLE inv.company_settings
      ADD CONSTRAINT company_settings_pin_chk
      CHECK (pin IS NULL OR pin ~ '^[0-9]{6}$');
  END IF;
END $$;

ALTER TABLE inv.onboarding_submission
  ALTER COLUMN company_id SET NOT NULL,
  ALTER COLUMN warehouse_id SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'onboarding_submission_company_uq'
      AND conrelid = 'inv.onboarding_submission'::regclass
  ) THEN
    ALTER TABLE inv.onboarding_submission
      ADD CONSTRAINT onboarding_submission_company_uq UNIQUE (company_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'onboarding_submission_warehouse_fk'
      AND conrelid = 'inv.onboarding_submission'::regclass
  ) THEN
    ALTER TABLE inv.onboarding_submission
      ADD CONSTRAINT onboarding_submission_warehouse_fk
      FOREIGN KEY (company_id, warehouse_id) REFERENCES inv.warehouse(company_id, id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS principal_session_secret_uq
  ON inv.principal_session (secret_hash);
CREATE INDEX IF NOT EXISTS principal_session_principal_idx
  ON inv.principal_session (principal_id);

CREATE TABLE IF NOT EXISTS inv.password_reset (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id uuid NOT NULL REFERENCES inv.principal(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_reset_principal_idx
  ON inv.password_reset (principal_id);

ALTER TABLE inv.device
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
CREATE INDEX IF NOT EXISTS device_actor_epoch_idx
  ON inv.device (company_id, actor_id, epoch) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS inv.offline_lease (
  company_id uuid NOT NULL,
  device_id uuid NOT NULL,
  epoch bigint NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  scope jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (company_id, device_id, epoch),
  FOREIGN KEY (company_id, device_id) REFERENCES inv.device(company_id, id) ON DELETE CASCADE,
  CHECK (expires_at > issued_at)
);

CREATE TABLE IF NOT EXISTS inv.snapshot_manifest (
  company_id uuid NOT NULL,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL,
  actor_id uuid NOT NULL REFERENCES inv.principal(id),
  generation uuid NOT NULL,
  base_rev bigint NOT NULL CHECK (base_rev >= 0),
  part_count int NOT NULL CHECK (part_count > 0),
  manifest jsonb NOT NULL,
  payload jsonb NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, device_id) REFERENCES inv.device(company_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS snapshot_manifest_expires_idx
  ON inv.snapshot_manifest (company_id, expires_at);

-- Enforce RLS + FORCE RLS on all tenant-owned Phase 01 tables
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'company_settings',
    'onboarding_submission',
    'offline_lease',
    'snapshot_manifest'
  ]
  LOOP
    EXECUTE format('ALTER TABLE inv.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE inv.%I FORCE ROW LEVEL SECURITY', tbl);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'inv' AND tablename = tbl AND policyname = 'scope'
    ) THEN
      EXECUTE format(
        'CREATE POLICY scope ON inv.%I USING (company_id = inv.tenant()) WITH CHECK (company_id = inv.tenant())',
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- Lock down global identity/auth tables with RLS and no direct runtime grants;
-- access is exclusively mediated by narrow SECURITY DEFINER broker functions below.
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'principal',
    'principal_session',
    'email_verification',
    'password_reset'
  ]
  LOOP
    EXECUTE format('ALTER TABLE inv.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE inv.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON TABLE inv.%I FROM PUBLIC', tbl);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
      EXECUTE format('REVOKE ALL ON TABLE inv.%I FROM inv_app', tbl);
    END IF;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_register_owner(
  p_owner_name text,
  p_email text,
  p_password_hash text,
  p_terms_version text,
  p_code_hash text
) RETURNS TABLE(principal_id uuid, conflict boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  v_norm_email text := lower(btrim(p_email));
  v_existing inv.principal%ROWTYPE;
  v_id uuid;
BEGIN
  SELECT * INTO v_existing FROM inv.principal WHERE lower(btrim(email)) = v_norm_email FOR UPDATE;
  IF FOUND THEN
    IF v_existing.email_verified_at IS NOT NULL THEN
      RETURN QUERY SELECT v_existing.id, true;
      RETURN;
    END IF;
    -- Resume unverified registration cleanly without creating duplicate principal
    UPDATE inv.principal
      SET owner_name = p_owner_name,
          password_hash = p_password_hash,
          terms_version = p_terms_version
      WHERE id = v_existing.id;
    INSERT INTO inv.email_verification (principal_id, code_hash, expires_at, sent_at)
      VALUES (v_existing.id, p_code_hash, now() + interval '15 minutes', now())
      ON CONFLICT (principal_id) DO UPDATE
        SET code_hash = excluded.code_hash,
            expires_at = excluded.expires_at,
            sent_at = excluded.sent_at;
    RETURN QUERY SELECT v_existing.id, false;
    RETURN;
  END IF;

  INSERT INTO inv.principal (auth_subject, owner_name, email, password_hash, terms_version)
    VALUES ('owner:' || v_norm_email, p_owner_name, v_norm_email, p_password_hash, p_terms_version)
    RETURNING id INTO v_id;

  INSERT INTO inv.email_verification (principal_id, code_hash, expires_at, sent_at)
    VALUES (v_id, p_code_hash, now() + interval '15 minutes', now());

  RETURN QUERY SELECT v_id, false;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_verify_email(
  p_principal_id uuid,
  p_code_hash text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  v_found uuid;
BEGIN
  SELECT ev.principal_id INTO v_found
  FROM inv.email_verification ev
  WHERE ev.principal_id = p_principal_id
    AND ev.code_hash = p_code_hash
    AND ev.expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE inv.principal
    SET email_verified_at = coalesce(email_verified_at, now())
    WHERE id = p_principal_id;

  DELETE FROM inv.email_verification WHERE principal_id = p_principal_id;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_lookup_login(p_email text)
RETURNS TABLE(
  principal_id uuid,
  owner_name text,
  password_hash text,
  email_verified_at timestamptz,
  disabled_at timestamptz
)
LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
  SELECT p.id, p.owner_name, p.password_hash, p.email_verified_at, p.disabled_at
  FROM inv.principal p
  WHERE lower(btrim(p.email)) = lower(btrim(p_email));
$$;

CREATE OR REPLACE FUNCTION inv.auth_create_session(
  p_principal_id uuid,
  p_secret_hash text,
  p_ttl_days int DEFAULT 30
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  v_sid uuid;
BEGIN
  INSERT INTO inv.principal_session (principal_id, secret_hash, expires_at)
    VALUES (p_principal_id, p_secret_hash, now() + make_interval(days => greatest(1, least(p_ttl_days, 90))))
    RETURNING id INTO v_sid;
  RETURN v_sid;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_verify_session(p_secret_hash text)
RETURNS TABLE(
  session_id uuid,
  principal_id uuid,
  email text,
  owner_name text,
  company_id uuid,
  legal_name text,
  access_epoch bigint,
  write_enabled boolean
)
LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
  SELECT
    s.id AS session_id,
    p.id AS principal_id,
    p.email,
    p.owner_name,
    c.id AS company_id,
    c.legal_name,
    c.access_epoch,
    c.write_enabled
  FROM inv.principal_session s
  JOIN inv.principal p ON p.id = s.principal_id
  LEFT JOIN inv.company c ON c.owner_id = p.id
  WHERE s.secret_hash = p_secret_hash
    AND s.expires_at > now()
    AND s.revoked_at IS NULL
    AND p.disabled_at IS NULL
    AND p.email_verified_at IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION inv.auth_revoke_session(p_secret_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
BEGIN
  UPDATE inv.principal_session
    SET revoked_at = now()
    WHERE secret_hash = p_secret_hash AND revoked_at IS NULL;
  RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_create_password_reset(
  p_email text,
  p_token_hash text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  v_pid uuid;
BEGIN
  SELECT id INTO v_pid
  FROM inv.principal
  WHERE lower(btrim(email)) = lower(btrim(p_email))
    AND disabled_at IS NULL
    AND email_verified_at IS NOT NULL;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  INSERT INTO inv.password_reset (principal_id, token_hash, expires_at)
    VALUES (v_pid, p_token_hash, now() + interval '30 minutes');
  RETURN v_pid;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_consume_password_reset(
  p_token_hash text,
  p_new_password_hash text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  v_reset inv.password_reset%ROWTYPE;
BEGIN
  SELECT * INTO v_reset
  FROM inv.password_reset
  WHERE token_hash = p_token_hash
    AND consumed_at IS NULL
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  UPDATE inv.principal
    SET password_hash = p_new_password_hash
    WHERE id = v_reset.principal_id;

  UPDATE inv.password_reset
    SET consumed_at = now()
    WHERE id = v_reset.id;

  -- Revoke all prior active sessions on password reset
  UPDATE inv.principal_session
    SET revoked_at = now()
    WHERE principal_id = v_reset.principal_id AND revoked_at IS NULL;

  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION inv.auth_provision_company(
  p_principal_id uuid,
  p_setup_id uuid,
  p_legal_name text,
  p_state text,
  p_address text,
  p_pin text,
  p_tax_status text,
  p_gstin text,
  p_fiscal_start text,
  p_warehouse_code text
) RETURNS TABLE(
  company_id uuid,
  warehouse_id uuid,
  location_id uuid,
  setup_version bigint,
  replayed boolean
)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  v_principal inv.principal%ROWTYPE;
  v_sub inv.onboarding_submission%ROWTYPE;
  v_existing_co uuid;
  v_co_id uuid;
  v_wh_id uuid;
  v_loc_id uuid;
  v_ver bigint;
BEGIN
  SELECT * INTO v_principal
  FROM inv.principal
  WHERE id = p_principal_id AND disabled_at IS NULL AND email_verified_at IS NOT NULL
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'VERIFIED_PRINCIPAL_REQUIRED' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_sub
  FROM inv.onboarding_submission os
  WHERE os.principal_id = p_principal_id AND os.setup_id = p_setup_id;
  IF FOUND THEN
    PERFORM set_config('app.company_id', v_sub.company_id::text, true);
    SELECT l.id INTO v_loc_id
    FROM inv.location l
    WHERE l.company_id = v_sub.company_id AND l.warehouse_id = v_sub.warehouse_id AND l.bucket = 'sellable'
    LIMIT 1;
    SELECT cs.version INTO v_ver
    FROM inv.company_settings cs
    WHERE cs.company_id = v_sub.company_id;
    RETURN QUERY SELECT v_sub.company_id, v_sub.warehouse_id, v_loc_id, coalesce(v_ver, 1::bigint), true;
    RETURN;
  END IF;

  SELECT c.id INTO v_existing_co FROM inv.company c WHERE c.owner_id = p_principal_id;
  IF FOUND THEN
    RAISE EXCEPTION 'COMPANY_ALREADY_EXISTS' USING ERRCODE = '23505';
  END IF;

  v_co_id := gen_random_uuid();
  PERFORM set_config('app.company_id', v_co_id::text, true);

  INSERT INTO inv.company (id, owner_id, legal_name, timezone, currency)
    VALUES (v_co_id, p_principal_id, p_legal_name, 'Asia/Kolkata', 'INR');

  INSERT INTO inv.stream (company_id) VALUES (v_co_id);

  INSERT INTO inv.subscription (company_id, state, paid_until, limits)
    VALUES (
      v_co_id,
      'trial',
      now() + interval '14 days',
      '{"movement_documents":5000,"skus":10000,"storage_bytes":2147483648,"warehouses":2}'::jsonb
    );

  INSERT INTO inv.company_settings (
    company_id, tax_status, gstin, fiscal_start, state, address, pin
  ) VALUES (
    v_co_id, p_tax_status, p_gstin, p_fiscal_start, p_state, p_address, p_pin
  ) RETURNING version INTO v_ver;

  INSERT INTO inv.warehouse (company_id, code, name)
    VALUES (v_co_id, upper(btrim(p_warehouse_code)), 'Primary Warehouse')
    RETURNING id INTO v_wh_id;

  INSERT INTO inv.location (company_id, code, bucket, warehouse_id)
    VALUES (v_co_id, upper(btrim(p_warehouse_code)) || '-SELLABLE', 'sellable', v_wh_id)
    RETURNING id INTO v_loc_id;

  INSERT INTO inv.onboarding_submission (principal_id, setup_id, company_id, warehouse_id)
    VALUES (p_principal_id, p_setup_id, v_co_id, v_wh_id);

  RETURN QUERY SELECT v_co_id, v_wh_id, v_loc_id, v_ver, false;
END $$;

REVOKE ALL ON FUNCTION inv.auth_register_owner(text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_verify_email(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_lookup_login(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_create_session(uuid, text, int) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_verify_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_revoke_session(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_create_password_reset(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_consume_password_reset(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION inv.auth_provision_company(uuid, uuid, text, text, text, text, text, text, text, text) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT SELECT, INSERT, UPDATE ON inv.company_settings TO inv_app;
    GRANT SELECT, INSERT ON inv.onboarding_submission TO inv_app;
    GRANT SELECT, INSERT, UPDATE ON inv.offline_lease TO inv_app;
    GRANT SELECT, INSERT ON inv.snapshot_manifest TO inv_app;

    GRANT EXECUTE ON FUNCTION inv.auth_register_owner(text, text, text, text, text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_verify_email(uuid, text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_lookup_login(text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_create_session(uuid, text, int) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_verify_session(text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_revoke_session(text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_create_password_reset(text, text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_consume_password_reset(text, text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_provision_company(uuid, uuid, text, text, text, text, text, text, text, text) TO inv_app;
  END IF;
END $$;
