BEGIN;

-- Phase 02: Item Masters, Taxonomy, Specs, Rates, Price Lists, Addresses, Imports, Labels
CREATE TABLE IF NOT EXISTS inv.category (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  parent_id uuid,
  description text,
  archived_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, parent_id) REFERENCES inv.category(company_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS category_name_ci ON inv.category (company_id, lower(btrim(name))) WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS inv.brand (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  description text,
  archived_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS brand_name_ci ON inv.brand (company_id, lower(btrim(name))) WHERE archived_at IS NULL;

CREATE TABLE IF NOT EXISTS inv.attribute_def (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL,
  key_name text NOT NULL CHECK (btrim(key_name) <> ''),
  label text NOT NULL CHECK (btrim(label) <> ''),
  data_type text NOT NULL CHECK (data_type IN ('text', 'number', 'select', 'boolean', 'date')),
  unit_hint text,
  allowed_values jsonb NOT NULL DEFAULT '[]'::jsonb,
  required boolean NOT NULL DEFAULT false,
  sort_order int NOT NULL DEFAULT 0,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, category_id, key_name),
  FOREIGN KEY (company_id, category_id) REFERENCES inv.category(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.variant_group (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  axes jsonb NOT NULL DEFAULT '[]'::jsonb,
  base_unit_id uuid NOT NULL,
  category_id uuid,
  brand_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, base_unit_id) REFERENCES inv.unit(company_id, id),
  FOREIGN KEY (company_id, category_id) REFERENCES inv.category(company_id, id),
  FOREIGN KEY (company_id, brand_id) REFERENCES inv.brand(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.item_profile (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  item_id uuid NOT NULL,
  category_id uuid,
  brand_id uuid,
  variant_group_id uuid,
  variant_signature text,
  hsn_sac text,
  tax_rate numeric(5,2) NOT NULL DEFAULT 18.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  purchase_rate numeric(24,6) CHECK (purchase_rate IS NULL OR purchase_rate >= 0),
  sales_rate numeric(24,6) CHECK (sales_rate IS NULL OR sales_rate >= 0),
  mrp numeric(24,6) CHECK (mrp IS NULL OR mrp >= 0),
  preferred_supplier_id uuid,
  lead_time_days int CHECK (lead_time_days IS NULL OR lead_time_days >= 0),
  min_order_qty numeric(24,6) CHECK (min_order_qty IS NULL OR min_order_qty >= 0),
  description text,
  dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, item_id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.item(company_id, id),
  FOREIGN KEY (company_id, category_id) REFERENCES inv.category(company_id, id),
  FOREIGN KEY (company_id, brand_id) REFERENCES inv.brand(company_id, id),
  FOREIGN KEY (company_id, variant_group_id) REFERENCES inv.variant_group(company_id, id),
  FOREIGN KEY (company_id, preferred_supplier_id) REFERENCES inv.party(company_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS item_variant_signature_uq
  ON inv.item_profile (company_id, variant_group_id, variant_signature)
  WHERE variant_group_id IS NOT NULL AND variant_signature IS NOT NULL;

CREATE TABLE IF NOT EXISTS inv.reorder_rule (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL,
  warehouse_id uuid NOT NULL,
  reorder_level numeric(24,6) NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  target_level numeric(24,6) NOT NULL DEFAULT 0 CHECK (target_level >= 0),
  safety_stock numeric(24,6) NOT NULL DEFAULT 0 CHECK (safety_stock >= 0),
  preferred_supplier_id uuid,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id),
  UNIQUE (company_id, item_id, warehouse_id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.item(company_id, id),
  FOREIGN KEY (company_id, warehouse_id) REFERENCES inv.warehouse(company_id, id),
  FOREIGN KEY (company_id, preferred_supplier_id) REFERENCES inv.party(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.party_address (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  party_id uuid NOT NULL,
  label text NOT NULL DEFAULT 'Primary',
  kind text NOT NULL DEFAULT 'billing' CHECK (kind IN ('billing', 'shipping', 'both')),
  line1 text NOT NULL,
  line2 text,
  city text NOT NULL,
  state_code text NOT NULL,
  pin_code text NOT NULL,
  phone text,
  email text,
  is_default boolean NOT NULL DEFAULT false,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, party_id) REFERENCES inv.party(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.price_list (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  side text NOT NULL CHECK (side IN ('sales', 'purchase')),
  currency char(3) NOT NULL DEFAULT 'INR',
  party_id uuid,
  valid_from date NOT NULL DEFAULT current_date,
  valid_to date,
  state text NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published', 'archived')),
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, party_id) REFERENCES inv.party(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.price_tier (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  price_list_id uuid NOT NULL,
  item_id uuid NOT NULL,
  unit_id uuid NOT NULL,
  min_qty numeric(24,6) NOT NULL DEFAULT 1 CHECK (min_qty > 0),
  rate numeric(24,6) NOT NULL CHECK (rate >= 0),
  discount_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_pct >= 0 AND discount_pct <= 100),
  PRIMARY KEY (company_id, id),
  FOREIGN KEY (company_id, price_list_id) REFERENCES inv.price_list(company_id, id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.item(company_id, id),
  FOREIGN KEY (company_id, unit_id) REFERENCES inv.unit(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.import_batch (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('items', 'parties', 'openings', 'employees')),
  file_name text NOT NULL,
  file_digest text NOT NULL,
  idempotency_key text,
  state text NOT NULL DEFAULT 'staged' CHECK (state IN ('staged', 'validated', 'committed', 'failed')),
  total_rows int NOT NULL DEFAULT 0,
  valid_rows int NOT NULL DEFAULT 0,
  error_rows int NOT NULL DEFAULT 0,
  mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  committed_at timestamptz,
  PRIMARY KEY (company_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS import_batch_idem
  ON inv.import_batch (company_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS inv.import_row (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  batch_id uuid NOT NULL,
  row_no int NOT NULL CHECK (row_no > 0),
  raw_data jsonb NOT NULL,
  status text NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'error', 'imported')),
  errors jsonb NOT NULL DEFAULT '[]'::jsonb,
  result_id uuid,
  PRIMARY KEY (company_id, batch_id, row_no),
  FOREIGN KEY (company_id, batch_id) REFERENCES inv.import_batch(company_id, id)
);

CREATE TABLE IF NOT EXISTS inv.label_template (
  company_id uuid NOT NULL REFERENCES inv.company(id),
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (btrim(name) <> ''),
  symbology text NOT NULL DEFAULT 'qr' CHECK (symbology IN ('qr', 'code128')),
  width_mm int NOT NULL DEFAULT 50 CHECK (width_mm BETWEEN 20 AND 210),
  height_mm int NOT NULL DEFAULT 30 CHECK (height_mm BETWEEN 15 AND 297),
  fields jsonb NOT NULL DEFAULT '["sku","name","unit","lot"]'::jsonb,
  is_default boolean NOT NULL DEFAULT false,
  version bigint NOT NULL DEFAULT 1,
  PRIMARY KEY (company_id, id)
);

ALTER TABLE inv.party
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS pan text,
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS credit_limit numeric(22,2) CHECK (credit_limit IS NULL OR credit_limit >= 0);

ALTER TABLE inv.employee
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS designation text,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE inv.warehouse
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS state_code text,
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

ALTER TABLE inv.location
  ADD COLUMN IF NOT EXISTS name text,
  ADD COLUMN IF NOT EXISTS frozen_by_count_id uuid,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

COMMIT;
