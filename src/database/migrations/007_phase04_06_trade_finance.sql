BEGIN;

-- Phases 04-06: Purchasing, Inspection, Sales, Packing, Direct Supply, Payments, Expenses
CREATE TABLE IF NOT EXISTS inv.inspection_split (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  doc_id uuid NOT NULL,
  source_line_id uuid NOT NULL,
  passed_qty numeric(24,6) NOT NULL DEFAULT 0 CHECK (passed_qty >= 0),
  rejected_qty numeric(24,6) NOT NULL DEFAULT 0 CHECK (rejected_qty >= 0),
  pending_qty numeric(24,6) NOT NULL DEFAULT 0 CHECK (pending_qty >= 0),
  disposition text NOT NULL CHECK (disposition IN ('pass', 'reject', 'mixed', 'quarantine')),
  notes text,
  inspected_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, doc_id) REFERENCES inv.document(company_id, id),
  FOREIGN KEY (company_id, source_line_id) REFERENCES inv.doc_line(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.external_supply (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sales_order_line_id uuid NOT NULL,
  supplier_id uuid NOT NULL,
  po_doc_id uuid,
  delivery_proof_ref text,
  qty numeric(24,6) NOT NULL CHECK (qty > 0),
  state text NOT NULL DEFAULT 'planned' CHECK (state IN ('planned', 'ordered', 'delivered', 'billed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, sales_order_line_id) REFERENCES inv.doc_line(company_id, id),
  FOREIGN KEY (company_id, supplier_id) REFERENCES inv.party(company_id, id),
  FOREIGN KEY (company_id, po_doc_id) REFERENCES inv.document(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.shipment (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  doc_id uuid NOT NULL,
  sales_order_id uuid,
  carrier text,
  tracking_no text,
  vehicle_no text,
  eway_bill_no text,
  state text NOT NULL DEFAULT 'packing' CHECK (state IN ('packing', 'sealed', 'dispatched', 'delivered', 'cancelled')),
  sealed_at timestamptz,
  dispatched_at timestamptz,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, doc_id) REFERENCES inv.document(company_id, id),
  FOREIGN KEY (company_id, sales_order_id) REFERENCES inv.document(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.package_line (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  shipment_id uuid NOT NULL,
  package_no text NOT NULL,
  item_id uuid NOT NULL,
  key_id uuid NOT NULL,
  qty numeric(24,6) NOT NULL CHECK (qty > 0),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, shipment_id) REFERENCES inv.shipment(company_id, id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.item(company_id, id),
  FOREIGN KEY (company_id, key_id) REFERENCES inv.stock_key(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.tax_line (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  doc_id uuid NOT NULL,
  doc_line_id uuid,
  hsn_sac text,
  tax_code text NOT NULL DEFAULT 'GST',
  rate numeric(5,2) NOT NULL CHECK (rate >= 0 AND rate <= 100),
  taxable_amount numeric(22,2) NOT NULL,
  cgst numeric(22,2) NOT NULL DEFAULT 0,
  sgst numeric(22,2) NOT NULL DEFAULT 0,
  igst numeric(22,2) NOT NULL DEFAULT 0,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, doc_id) REFERENCES inv.document(company_id, id),
  FOREIGN KEY (company_id, doc_line_id) REFERENCES inv.doc_line(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.payment_detail (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  doc_id uuid NOT NULL,
  direction text NOT NULL CHECK (direction IN ('in', 'out', 'refund_in', 'refund_out')),
  mode text NOT NULL CHECK (mode IN ('cash', 'bank_transfer', 'upi', 'cheque', 'card', 'other')),
  reference_no text,
  bank_name text,
  amount numeric(22,2) NOT NULL CHECK (amount > 0),
  unallocated numeric(22,2) NOT NULL DEFAULT 0 CHECK (unallocated >= 0),
  notes text,
  PRIMARY KEY (company_id, doc_id),
  FOREIGN KEY (company_id, doc_id) REFERENCES inv.document(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.expense_category (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  kind text NOT NULL DEFAULT 'operating' CHECK (kind IN ('operating', 'direct_job', 'freight', 'maintenance', 'labour')),
  archived_at timestamptz,
  PRIMARY KEY (company_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS expense_cat_name_ci ON inv.expense_category (company_id, lower(btrim(name)));

CREATE TABLE IF NOT EXISTS inv.cost_link (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  expense_doc_id uuid NOT NULL,
  target_type text NOT NULL CHECK (target_type IN ('production_run', 'job_work_order', 'purchase_order', 'shipment', 'asset')),
  target_id uuid NOT NULL,
  amount numeric(22,2) NOT NULL CHECK (amount >= 0),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, expense_doc_id) REFERENCES inv.document(company_id, id)
);

COMMIT;
