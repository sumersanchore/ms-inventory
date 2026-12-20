BEGIN;

-- Keep table access behind the existing SECURITY DEFINER functions while
-- retaining FORCE ROW LEVEL SECURITY for both runtime and migration owners.
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['principal', 'principal_session', 'email_verification', 'password_reset']
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE inv.%I FROM inv_app', tbl);
    EXECUTE format('CREATE POLICY auth_broker ON inv.%I TO %I USING (true) WITH CHECK (true)', tbl, current_user);
  END LOOP;

  EXECUTE format('CREATE POLICY resolve_owner ON inv.company FOR SELECT TO %I USING (true)', current_user);
  EXECUTE format('CREATE POLICY resolve_owner_subscription ON inv.subscription FOR SELECT TO %I USING (true)', current_user);
END $$;

REVOKE ALL ON SCHEMA inv_staff FROM inv_app;
REVOKE ALL ON ALL TABLES IN SCHEMA inv_staff FROM inv_app;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA inv_staff FROM PUBLIC, inv_app;
REVOKE EXECUTE ON FUNCTION inv.auth_provision_company(uuid, uuid, text, text, text, text, text, text, text, text) FROM inv_app;
REVOKE EXECUTE ON FUNCTION inv.auth_verify_session(text) FROM inv_app;

CREATE OR REPLACE FUNCTION inv.resolve_owner_company(p_owner_id uuid)
RETURNS TABLE(company_id uuid, legal_name text, access_epoch bigint, write_enabled boolean)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, inv
AS $$
  SELECT c.id, c.legal_name, c.access_epoch,
         c.write_enabled AND coalesce(
           (s.state IN ('trial', 'active') AND s.paid_until > now())
           OR (s.state = 'grace' AND s.grace_until > now()), false)
  FROM inv.company c
  LEFT JOIN inv.subscription s ON s.company_id = c.id
  WHERE c.owner_id = p_owner_id;
$$;

CREATE FUNCTION inv.auth_resolve_session(p_secret_hash text)
RETURNS TABLE(session_id uuid, principal_id uuid, email text, display_name text, email_verified_at timestamptz)
LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
  SELECT s.id, p.id, p.email, coalesce(p.display_name, p.owner_name), p.email_verified_at
  FROM inv.principal_session s
  JOIN inv.principal p ON p.id = s.principal_id
  WHERE s.secret_hash = p_secret_hash AND s.revoked_at IS NULL
    AND s.expires_at > now() AND p.disabled_at IS NULL;
$$;
REVOKE ALL ON FUNCTION inv.auth_resolve_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inv.auth_resolve_session(text) TO inv_app;

CREATE OR REPLACE FUNCTION inv.auth_register_owner(
  p_owner_name text, p_email text, p_password_hash text, p_terms_version text, p_code_hash text
)
RETURNS TABLE(principal_id uuid, conflict boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  normalized_email text := lower(btrim(p_email));
  created_id uuid;
BEGIN
  INSERT INTO inv.principal(auth_subject, owner_name, display_name, email, password_hash, terms_version)
  VALUES ('owner:' || normalized_email, p_owner_name, p_owner_name, normalized_email, p_password_hash, p_terms_version)
  ON CONFLICT DO NOTHING RETURNING id INTO created_id;
  IF created_id IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, true;
    RETURN;
  END IF;

  INSERT INTO inv.email_verification(principal_id, code_hash, expires_at)
  VALUES (created_id, p_code_hash, now() + interval '15 minutes');
  RETURN QUERY SELECT created_id, false;
END;
$$;

CREATE OR REPLACE FUNCTION inv.auth_verify_email(p_principal_id uuid, p_code_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  expected_hash text;
BEGIN
  SELECT ev.code_hash INTO expected_hash
  FROM inv.email_verification ev
  WHERE ev.principal_id = p_principal_id AND ev.expires_at > now() AND ev.attempts < 10
  FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF expected_hash <> p_code_hash THEN
    UPDATE inv.email_verification SET attempts = attempts + 1 WHERE principal_id = p_principal_id;
    RETURN false;
  END IF;

  UPDATE inv.principal SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = p_principal_id;
  DELETE FROM inv.email_verification WHERE principal_id = p_principal_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION inv.auth_consume_password_reset(p_token_hash text, p_new_password_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  target uuid;
BEGIN
  UPDATE inv.password_reset SET used_at = now()
  WHERE token_hash = p_token_hash AND used_at IS NULL AND expires_at > now()
  RETURNING principal_id INTO target;
  IF NOT FOUND THEN RETURN false; END IF;

  UPDATE inv.principal SET password_hash = p_new_password_hash WHERE id = target;
  UPDATE inv.principal_session SET revoked_at = now() WHERE principal_id = target AND revoked_at IS NULL;
  UPDATE inv.password_reset SET used_at = now() WHERE principal_id = target AND used_at IS NULL;
  RETURN true;
END;
$$;

COMMIT;
