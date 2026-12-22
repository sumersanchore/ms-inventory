BEGIN;

-- Direct registration for the testing phase. Keep the old broker and OTP tables
-- for compatibility with already installed databases and older application builds.
CREATE FUNCTION inv.auth_register_owner_direct(
  p_owner_name text, p_email text, p_password_hash text, p_terms_version text
)
RETURNS TABLE(principal_id uuid, conflict boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  created_id uuid;
  normalized_email text := lower(btrim(p_email));
BEGIN
  INSERT INTO inv.principal(auth_subject, owner_name, display_name, email, password_hash, terms_version, email_verified_at)
  VALUES ('owner:' || normalized_email, p_owner_name, p_owner_name, normalized_email,
          p_password_hash, p_terms_version, now())
  ON CONFLICT DO NOTHING RETURNING id INTO created_id;
  IF created_id IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, true;
    RETURN;
  END IF;
  RETURN QUERY SELECT created_id, false;
END;
$$;

REVOKE ALL ON FUNCTION inv.auth_register_owner_direct(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inv.auth_register_owner_direct(text, text, text, text) TO inv_app;

-- Older pending registrations can continue after a successful password sign-in.
CREATE FUNCTION inv.auth_complete_unverified_session(p_session_hash text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, inv
AS $$
DECLARE
  target_id uuid;
BEGIN
  SELECT p.id INTO target_id
  FROM inv.principal_session AS s
  JOIN inv.principal AS p ON p.id = s.principal_id
  WHERE s.secret_hash = p_session_hash AND s.revoked_at IS NULL
    AND s.expires_at > now() AND p.disabled_at IS NULL
  FOR UPDATE OF p;
  IF target_id IS NULL THEN RETURN false; END IF;
  UPDATE inv.principal SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = target_id;
  DELETE FROM inv.email_verification WHERE principal_id = target_id;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION inv.auth_complete_unverified_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION inv.auth_complete_unverified_session(text) TO inv_app;

COMMIT;
