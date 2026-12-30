-- 018_member_owner_principal.sql
-- Ensures employee sessions resolve a valid inv.principal(id) (the company owner_id)
-- alongside member_id, so all existing foreign keys on command_receipt, change_set,
-- audit_event, and stock_count work cleanly when an employee posts transactions.

DROP FUNCTION IF EXISTS inv.auth_resolve_member_session(text);

CREATE FUNCTION inv.auth_resolve_member_session(p_token_hash text)
RETURNS TABLE (
  company_id uuid,
  member_id uuid,
  owner_principal_id uuid,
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
    c.owner_id AS owner_principal_id,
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

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT EXECUTE ON FUNCTION inv.auth_resolve_member_session(text) TO inv_app;
  END IF;
END $$;
