BEGIN;

-- Phases 07-08: Production Costing, Genealogy, Job Work, Tools & Maintenance
CREATE TABLE IF NOT EXISTS inv.run_material (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  item_id uuid NOT NULL,
  key_id uuid NOT NULL,
  issued_qty numeric(24,6) NOT NULL DEFAULT 0 CHECK (issued_qty >= 0),
  returned_qty numeric(24,6) NOT NULL DEFAULT 0 CHECK (returned_qty >= 0),
  consumed_qty numeric(24,6) NOT NULL DEFAULT 0 CHECK (consumed_qty >= 0),
  issued_value numeric(30,6) NOT NULL DEFAULT 0,
  consumed_value numeric(30,6) NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, run_id, key_id),
  FOREIGN KEY (company_id, run_id) REFERENCES inv.production_run(company_id, id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.item(company_id, id),
  FOREIGN KEY (company_id, key_id) REFERENCES inv.stock_key(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.genealogy (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  input_key_id uuid NOT NULL,
  output_key_id uuid NOT NULL,
  input_qty numeric(24,6) NOT NULL CHECK (input_qty > 0),
  output_qty numeric(24,6) NOT NULL CHECK (output_qty > 0),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, run_id) REFERENCES inv.production_run(company_id, id),
  FOREIGN KEY (company_id, input_key_id) REFERENCES inv.stock_key(company_id, id),
  FOREIGN KEY (company_id, output_key_id) REFERENCES inv.stock_key(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.job_terms (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  doc_id uuid NOT NULL,
  processor_party_id uuid NOT NULL,
  operation_name text NOT NULL,
  expected_return_on date,
  conversion_ratio numeric(24,6) NOT NULL DEFAULT 1 CHECK (conversion_ratio > 0),
  processing_rate numeric(24,6) NOT NULL DEFAULT 0 CHECK (processing_rate >= 0),
  allowed_loss_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (allowed_loss_pct >= 0 AND allowed_loss_pct <= 100),
  closed_at timestamptz,
  notes text,
  PRIMARY KEY (company_id, doc_id),
  FOREIGN KEY (company_id, doc_id) REFERENCES inv.document(company_id, id),
  FOREIGN KEY (company_id, processor_party_id) REFERENCES inv.party(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.tool_service (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key_id uuid NOT NULL,
  service_type text NOT NULL CHECK (service_type IN ('repair', 'calibration', 'inspection', 'retirement', 'damage_report')),
  result text NOT NULL CHECK (result IN ('pending', 'pass', 'fail', 'retired')),
  cost numeric(22,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  vendor_name text,
  next_service_on date,
  notes text,
  performed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, key_id) REFERENCES inv.asset(company_id, key_id)
);

ALTER TABLE inv.asset
  ADD COLUMN IF NOT EXISTS condition text NOT NULL DEFAULT 'good'
    CHECK (condition IN ('good', 'checked_out', 'damaged', 'in_service', 'lost', 'retired')),
  ADD COLUMN IF NOT EXISTS purchase_date date,
  ADD COLUMN IF NOT EXISTS purchase_cost numeric(22,2),
  ADD COLUMN IF NOT EXISTS calibration_interval_days int;

ALTER TABLE inv.production_run
  ADD COLUMN IF NOT EXISTS planned_qty numeric(24,6) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS produced_qty numeric(24,6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS scrap_qty numeric(24,6) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS labour_cost numeric(22,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS overhead_cost numeric(22,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS scrap_recovery numeric(22,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT 'released'
    CHECK (state IN ('draft', 'released', 'in_progress', 'closed', 'cancelled'));

COMMIT;
