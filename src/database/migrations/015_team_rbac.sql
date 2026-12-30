-- 015_team_rbac.sql
-- Additive migration for Team Accounts & Role-Based Access Control (RBAC).
-- Preserves all existing owner access and forced RLS isolation.

CREATE TABLE IF NOT EXISTS inv.company_member (
  company_id uuid NOT NULL REFERENCES inv.company(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  employee_id uuid,
  display_name text NOT NULL,
  email text,
  role text NOT NULL CHECK (role IN ('owner', 'storekeeper', 'purchase_manager', 'sales_manager', 'production_qc', 'accountant')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  can_view_cost boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, employee_id) REFERENCES inv.employee(company_id, id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS company_member_role_idx
  ON inv.company_member(company_id, role, active);

ALTER TABLE inv.company_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE inv.company_member FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS company_member_tenant_policy ON inv.company_member;
CREATE POLICY company_member_tenant_policy ON inv.company_member
  USING (company_id = current_setting('app.company_id', true)::uuid)
  WITH CHECK (company_id = current_setting('app.company_id', true)::uuid);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'inv_app') THEN
    GRANT SELECT, INSERT, UPDATE ON inv.company_member TO inv_app;
  END IF;
END $$;
