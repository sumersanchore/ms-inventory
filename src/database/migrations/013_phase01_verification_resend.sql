BEGIN;

CREATE FUNCTION inv.auth_resend_verification(p_session_hash text, p_code_hash text)
RETURNS boolean
LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
  WITH issued AS (
    UPDATE inv.email_verification AS ev
    SET code_hash = p_code_hash, attempts = 0,
        sent_at = now(), expires_at = now() + interval '15 minutes'
    FROM inv.principal AS p, inv.principal_session AS s
    WHERE p.id = ev.principal_id AND p.email_verified_at IS NULL AND p.disabled_at IS NULL
      AND s.principal_id = p.id AND s.secret_hash = p_session_hash
      AND s.revoked_at IS NULL AND s.expires_at > now()
      AND ev.sent_at <= now() - interval '60 seconds'
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM issued);
$$;

REVOKE ALL ON FUNCTION inv.auth_resend_verification(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inv.auth_resend_verification(text, text) TO inv_app;

COMMIT;
