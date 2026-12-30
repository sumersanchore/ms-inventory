-- 017_fix_member_rls_and_login.sql
-- Fixes PostgreSQL 22P02 (invalid input syntax for type uuid: "") during employee login
-- when current_setting('app.company_id', true) is empty string before authentication.
-- Also ensures SECURITY DEFINER login/session functions work under FORCE ROW LEVEL SECURITY
-- while preserving strict tenant isolation for all normal inv_app queries.

DROP POLICY IF EXISTS company_member_tenant_policy ON inv.company_member;
CREATE POLICY company_member_tenant_policy ON inv.company_member
  USING (
    company_id = nullif(current_setting('app.company_id', true), '')::uuid
    OR current_setting('app.auth_lookup', true) = 'on'
  )
  WITH CHECK (
    company_id = nullif(current_setting('app.company_id', true), '')::uuid
  );

DROP POLICY IF EXISTS member_session_tenant_policy ON inv.member_session;
CREATE POLICY member_session_tenant_policy ON inv.member_session
  USING (
    company_id = nullif(current_setting('app.company_id', true), '')::uuid
    OR current_setting('app.auth_lookup', true) = 'on'
  )
  WITH CHECK (
    company_id = nullif(current_setting('app.company_id', true), '')::uuid
    OR current_setting('app.auth_lookup', true) = 'on'
  );

CREATE OR REPLACE FUNCTION inv.auth_lookup_member_login(p_email text)
RETURNS TABLE (
  company_id uuid,
  member_id uuid,
  display_name text,
  email text,
  role text,
  permissions jsonb,
  can_view_cost boolean,
  password_hash text,
  legal_name text,
  access_epoch bigint,
  write_enabled boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inv, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.auth_lookup', 'on', true);
  RETURN QUERY
  SELECT
    m.company_id,
    m.id AS member_id,
    m.display_name,
    m.email,
    m.role,
    m.permissions,
    m.can_view_cost,
    m.password_hash,
    c.legal_name,
    c.access_epoch,
    c.write_enabled AND coalesce(
      (s.state IN ('trial', 'active') AND s.paid_until > now())
      OR (s.state = 'grace' AND s.grace_until > now()), false) AS write_enabled
  FROM inv.company_member m
  JOIN inv.company c ON c.id = m.company_id
  LEFT JOIN inv.subscription s ON s.company_id = m.company_id
  WHERE m.active = true
    AND m.email IS NOT NULL
    AND lower(m.email) = lower(btrim(p_email))
    AND m.password_hash IS NOT NULL
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION inv.auth_create_member_session(
  p_company_id uuid,
  p_member_id uuid,
  p_token_hash text,
  p_days int DEFAULT 14
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inv, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.company_id', p_company_id::text, true);
  PERFORM set_config('app.auth_lookup', 'on', true);

  INSERT INTO inv.member_session (token_hash, company_id, member_id, expires_at)
  VALUES (p_token_hash, p_company_id, p_member_id, now() + make_interval(days => greatest(1, least(p_days, 30))));

  UPDATE inv.company_member
  SET last_login_at = now(), updated_at = now()
  WHERE company_id = p_company_id AND id = p_member_id;
END;
$$;

CREATE OR REPLACE FUNCTION inv.auth_resolve_member_session(p_token_hash text)
RETURNS TABLE (
  company_id uuid,
  member_id uuid,
  display_name text,
  email text,
  role text,
  permissions jsonb,
  can_view_cost boolean,
  legal_name text,
  access_epoch bigint,
  write_enabled boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inv, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.auth_lookup', 'on', true);
  RETURN QUERY
  SELECT
    m.company_id,
    m.id AS member_id,
    m.display_name,
    m.email,
    m.role,
    m.permissions,
    m.can_view_cost,
    c.legal_name,
    c.access_epoch,
    c.write_enabled AND coalesce(
      (s.state IN ('trial', 'active') AND s.paid_until > now())
      OR (s.state = 'grace' AND s.grace_until > now()), false) AS write_enabled
  FROM inv.member_session ms
  JOIN inv.company_member m ON m.company_id = ms.company_id AND m.id = ms.member_id
  JOIN inv.company c ON c.id = ms.company_id
  LEFT JOIN inv.subscription s ON s.company_id = ms.company_id
  WHERE ms.token_hash = p_token_hash
    AND ms.revoked_at IS NULL
    AND ms.expires_at > now()
    AND m.active = true
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION inv.auth_revoke_member_session(p_token_hash text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = inv, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.auth_lookup', 'on', true);
  UPDATE inv.member_session SET revoked_at = now() WHERE token_hash = p_token_hash AND revoked_at IS NULL;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT EXECUTE ON FUNCTION inv.auth_lookup_member_login(text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_create_member_session(uuid, uuid, text, int) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_resolve_member_session(text) TO inv_app;
    GRANT EXECUTE ON FUNCTION inv.auth_revoke_member_session(text) TO inv_app;
  END IF;
END $$;
