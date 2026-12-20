-- Phase 00 least-privilege runtime grants.
-- The app needs only migration metadata until a feature adds reviewed grants.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app' AND NOT rolsuper AND NOT rolbypassrls) THEN
    GRANT USAGE ON SCHEMA inv TO inv_app;
    GRANT USAGE ON SCHEMA inv_meta TO inv_app;
    GRANT SELECT ON inv_meta.schema_migrations TO inv_app;

    GRANT EXECUTE ON FUNCTION inv.tenant() TO inv_app;
  ELSE
    RAISE EXCEPTION 'A restricted inv_app role is required';
  END IF;
END $$;
