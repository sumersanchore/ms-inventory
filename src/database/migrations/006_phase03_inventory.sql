BEGIN;

-- Phase 03: Physical counts, freezes, recalls, saved reports, exports
CREATE TABLE IF NOT EXISTS inv.count_session (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  number text NOT NULL,
  warehouse_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'review', 'closed', 'cancelled')),
  blind boolean NOT NULL DEFAULT true,
  cutoff_rev bigint NOT NULL DEFAULT 0,
  notes text,
  started_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, number),
  FOREIGN KEY (company_id, warehouse_id) REFERENCES inv.warehouse(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.count_scope (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  count_id uuid NOT NULL,
  location_id uuid NOT NULL,
  PRIMARY KEY (company_id, count_id, location_id),
  FOREIGN KEY (company_id, count_id) REFERENCES inv.count_session(company_id, id),
  FOREIGN KEY (company_id, location_id) REFERENCES inv.location(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.count_line (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  count_id uuid NOT NULL,
  key_id uuid NOT NULL,
  location_id uuid NOT NULL,
  expected_qty numeric(24,6) NOT NULL DEFAULT 0,
  observed_qty numeric(24,6),
  variance_qty numeric(24,6),
  adjustment_doc_id uuid,
  note text,
  counted_at timestamptz,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, count_id, key_id, location_id),
  FOREIGN KEY (company_id, count_id) REFERENCES inv.count_session(company_id, id),
  FOREIGN KEY (company_id, key_id) REFERENCES inv.stock_key(company_id, id),
  FOREIGN KEY (company_id, location_id) REFERENCES inv.location(company_id, id),
  FOREIGN KEY (company_id, adjustment_doc_id) REFERENCES inv.document(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.lot_recall (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('hold', 'recall', 'release')),
  reason text NOT NULL,
  affected_qty numeric(24,6) NOT NULL DEFAULT 0,
  created_by uuid NOT NULL REFERENCES inv.principal(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, key_id) REFERENCES inv.stock_key(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.saved_report (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  report_key text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.export_job (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  report_key text NOT NULL,
  format text NOT NULL CHECK (format IN ('csv', 'json', 'xlsx', 'pdf')),
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'ready', 'failed', 'expired')),
  file_name text,
  content_text text,
  row_count int,
  as_of_rev bigint,
  error_message text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id)
);

COMMIT;
