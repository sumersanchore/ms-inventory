BEGIN;

-- Phase 09-10: Notifications, Automation, Tax Versions, Document Series, Security, Billing, Support, Isolated Staff
CREATE TABLE IF NOT EXISTS inv.notification_rule (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('low_stock', 'overdue_po', 'overdue_tool', 'pending_job_work', 'sync_conflict', 'expiry_soon', 'draft_po')),
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'webhook')),
  target text,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  enabled boolean NOT NULL DEFAULT true,
  is_automation boolean NOT NULL DEFAULT false,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.notification_delivery (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  rule_id uuid,
  episode_key text NOT NULL,
  channel text NOT NULL DEFAULT 'in_app',
  title text NOT NULL,
  body text NOT NULL,
  source_href text,
  read_at timestamptz,
  delivered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, episode_key, channel),
  FOREIGN KEY (company_id, rule_id) REFERENCES inv.notification_rule(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.tax_code_version (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  rate numeric(5,2) NOT NULL CHECK (rate >= 0 AND rate <= 100),
  effective_from date NOT NULL,
  effective_to date,
  is_default boolean NOT NULL DEFAULT false,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, code, effective_from)
);

CREATE TABLE IF NOT EXISTS inv.invoice_series (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  doc_kind text NOT NULL,
  prefix text NOT NULL,
  padding int NOT NULL DEFAULT 4 CHECK (padding BETWEEN 1 AND 10),
  reset_policy text NOT NULL DEFAULT 'fiscal_year' CHECK (reset_policy IN ('fiscal_year', 'calendar_year', 'never')),
  template_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_default boolean NOT NULL DEFAULT true,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, doc_kind, prefix)
);

CREATE TABLE IF NOT EXISTS inv.owner_transfer (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  from_owner_id uuid NOT NULL REFERENCES inv.principal(id),
  to_email text NOT NULL,
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  PRIMARY KEY (company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.retention_hold (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  reason text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  placed_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  PRIMARY KEY (company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.ticket (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'pending_customer', 'resolved', 'closed')),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.support_grant (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  ticket_id uuid,
  scope text NOT NULL CHECK (scope IN ('metadata', 'sync_diagnostics', 'ledger_read')),
  reason text NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, ticket_id) REFERENCES inv.ticket(company_id, id)
);

-- Isolated platform staff control plane (separate schema from tenant data)
CREATE SCHEMA IF NOT EXISTS inv_staff;

CREATE TABLE IF NOT EXISTS inv_staff.staff_identity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('super_admin', 'billing_ops', 'support_agent', 'readonly_auditor')),
  password_hash text NOT NULL,
  mfa_secret text,
  mfa_enabled boolean NOT NULL DEFAULT true,
  disabled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inv_staff.staff_session (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES inv_staff.staff_identity(id) ON DELETE CASCADE,
  secret_hash text NOT NULL UNIQUE,
  mfa_verified_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inv_staff.offer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'flat_inr')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  max_redemptions int CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  redeemed_count int NOT NULL DEFAULT 0,
  valid_from date NOT NULL DEFAULT current_date,
  valid_to date,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inv_staff.staff_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid REFERENCES inv_staff.staff_identity(id),
  action text NOT NULL,
  target_company_id uuid,
  target_ref text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  at_time timestamptz NOT NULL DEFAULT now()
);

-- Enable FORCE RLS on every new inv.* table that has company_id
DO $$
DECLARE t record;
BEGIN
  FOR t IN
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN information_schema.tables tb
      ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name
    WHERE c.table_schema = 'inv'
      AND c.column_name = 'company_id'
      AND tb.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('ALTER TABLE inv.%I ENABLE ROW LEVEL SECURITY', t.table_name);
    EXECUTE format('ALTER TABLE inv.%I FORCE ROW LEVEL SECURITY', t.table_name);
    EXECUTE format('DROP POLICY IF EXISTS scope ON inv.%I', t.table_name);
    EXECUTE format('CREATE POLICY scope ON inv.%I USING (company_id = inv.tenant()) WITH CHECK (company_id = inv.tenant())', t.table_name);
  END LOOP;
END $$;

-- Grant least-privilege runtime access to inv_app across all Phase 02-10 tables
DO $$
DECLARE t record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT USAGE ON SCHEMA inv_staff TO inv_app;
    GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA inv_staff TO inv_app;

    FOR t IN
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'inv' AND table_type = 'BASE TABLE'
    LOOP
      IF t.table_name IN ('movement','change_set','command_receipt','audit_event','wip_entry','allocation') THEN
        EXECUTE format('GRANT SELECT, INSERT ON inv.%I TO inv_app', t.table_name);
      ELSE
        EXECUTE format('GRANT SELECT, INSERT, UPDATE ON inv.%I TO inv_app', t.table_name);
      END IF;
    END LOOP;
  END IF;
END $$;

-- Narrow SECURITY DEFINER metadata-only listing for isolated staff console
CREATE OR REPLACE FUNCTION inv_staff.list_companies_metadata()
RETURNS TABLE(
  company_id uuid,
  legal_name text,
  timezone text,
  currency char(3),
  write_enabled boolean,
  access_epoch bigint,
  sub_state text,
  paid_until timestamptz,
  grace_until timestamptz
)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, inv
AS $$
  SELECT c.id, c.legal_name, c.timezone, c.currency, c.write_enabled, c.access_epoch,
         coalesce(s.state, 'none'), s.paid_until, s.grace_until
  FROM inv.company c
  LEFT JOIN inv.subscription s ON s.company_id = c.id
  ORDER BY c.legal_name ASC;
$$;
REVOKE EXECUTE ON FUNCTION inv_staff.list_companies_metadata() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT EXECUTE ON FUNCTION inv_staff.list_companies_metadata() TO inv_app;
  END IF;
END $$;

-- Narrow SECURITY DEFINER lookup for staff console job health metadata
CREATE OR REPLACE FUNCTION inv_staff.list_jobs_metadata(p_limit int DEFAULT 50)
RETURNS TABLE(
  company_id uuid,
  job_id uuid,
  kind text,
  attempts int,
  due_at timestamptz,
  done_at timestamptz,
  last_error_code text
)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, inv
AS $$
  SELECT company_id, id, kind, attempts, due_at, done_at, last_error_code
  FROM inv.job
  ORDER BY done_at NULLS FIRST, due_at DESC
  LIMIT greatest(1, least(p_limit, 200));
$$;
REVOKE EXECUTE ON FUNCTION inv_staff.list_jobs_metadata(int) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT EXECUTE ON FUNCTION inv_staff.list_jobs_metadata(int) TO inv_app;
  END IF;
END $$;

-- Narrow SECURITY DEFINER lookup for staff console ticket metadata
CREATE OR REPLACE FUNCTION inv_staff.list_tickets_metadata(p_limit int DEFAULT 50)
RETURNS TABLE(
  company_id uuid,
  ticket_id uuid,
  legal_name text,
  subject text,
  category text,
  priority text,
  state text,
  created_at timestamptz,
  has_active_grant boolean
)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, inv
AS $$
  SELECT t.company_id, t.id, c.legal_name, t.subject, t.category, t.priority, t.state, t.created_at,
         EXISTS (
           SELECT 1 FROM inv.support_grant g
           WHERE g.company_id = t.company_id AND g.revoked_at IS NULL AND g.expires_at > now()
         ) AS has_active_grant
  FROM inv.ticket t
  JOIN inv.company c ON c.id = t.company_id
  ORDER BY t.created_at DESC
  LIMIT greatest(1, least(p_limit, 200));
$$;
REVOKE EXECUTE ON FUNCTION inv_staff.list_tickets_metadata(int) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT EXECUTE ON FUNCTION inv_staff.list_tickets_metadata(int) TO inv_app;
  END IF;
END $$;

-- Narrow SECURITY DEFINER lookup for staff payment events
CREATE OR REPLACE FUNCTION inv_staff.list_payment_events_metadata(p_limit int DEFAULT 50)
RETURNS TABLE(
  company_id uuid,
  legal_name text,
  provider text,
  event_id text,
  status text,
  received_at timestamptz
)
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, inv
AS $$
  SELECT e.company_id, c.legal_name, e.provider, e.event_id, e.status, e.received_at
  FROM inv.payment_event e
  JOIN inv.company c ON c.id = e.company_id
  ORDER BY e.received_at DESC
  LIMIT greatest(1, least(p_limit, 200));
$$;
REVOKE EXECUTE ON FUNCTION inv_staff.list_payment_events_metadata(int) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT EXECUTE ON FUNCTION inv_staff.list_payment_events_metadata(int) TO inv_app;
  END IF;
END $$;

COMMIT;
