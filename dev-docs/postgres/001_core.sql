BEGIN;
CREATE SCHEMA inv;
SET LOCAL search_path = inv, pg_catalog;

-- The global identity directory is private to the authentication service.
CREATE TABLE principal (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject text NOT NULL UNIQUE, disabled_at timestamptz
);
CREATE TABLE company (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES principal,
  legal_name text NOT NULL, timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  currency char(3) NOT NULL DEFAULT 'INR',
  lock_through date, access_epoch bigint NOT NULL DEFAULT 1,
  write_enabled boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 1
);
CREATE TABLE stream (
  company_id uuid PRIMARY KEY REFERENCES company,
  head bigint NOT NULL DEFAULT 0, floor_rev bigint NOT NULL DEFAULT 0,
  generation uuid NOT NULL DEFAULT gen_random_uuid(),
  CHECK (head >= floor_rev AND floor_rev >= 0)
);
CREATE TABLE device (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES principal, epoch bigint NOT NULL,
  label text NOT NULL, enrolled_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz, PRIMARY KEY(company_id,id)
);
CREATE TABLE command_receipt (
  company_id uuid REFERENCES company, id uuid,
  device_id uuid NOT NULL, actor_id uuid NOT NULL REFERENCES principal,
  payload_hash text NOT NULL, kind text NOT NULL,
  outcome text NOT NULL CHECK(outcome IN ('applied','conflict','rejected')),
  result jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(company_id,id), FOREIGN KEY(company_id,device_id) REFERENCES device
);
CREATE TABLE change_set (
  company_id uuid REFERENCES company, rev bigint,
  command_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(company_id,rev), UNIQUE(company_id,command_id),
  FOREIGN KEY(company_id,command_id) REFERENCES command_receipt
);
CREATE TABLE audit_event (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES principal, command_id uuid,
  action text NOT NULL, subject text NOT NULL, reason text, diff jsonb,
  at_time timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(company_id,id),
  FOREIGN KEY(company_id,command_id) REFERENCES command_receipt
);
CREATE TABLE job (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  kind text NOT NULL, dedupe_key text NOT NULL, args jsonb NOT NULL,
  due_at timestamptz NOT NULL DEFAULT now(), lease_until timestamptz,
  lease_token uuid, attempts int NOT NULL DEFAULT 0, done_at timestamptz,
  last_error_code text, PRIMARY KEY(company_id,id), UNIQUE(company_id,kind,dedupe_key)
);
CREATE INDEX job_ready ON job(company_id,due_at) WHERE done_at IS NULL;

CREATE TABLE unit (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  symbol text NOT NULL, places smallint NOT NULL CHECK(places BETWEEN 0 AND 6),
  PRIMARY KEY(company_id,id), UNIQUE(company_id,symbol)
);
CREATE TABLE item (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  sku text NOT NULL CHECK(btrim(sku)<>''), name text NOT NULL, kind text NOT NULL,
  base_unit_id uuid NOT NULL, tracking text NOT NULL DEFAULT 'none'
    CHECK(tracking IN ('none','lot','serial')),
  specs jsonb NOT NULL DEFAULT '{}', version bigint NOT NULL DEFAULT 1,
  archived_at timestamptz, PRIMARY KEY(company_id,id),
  FOREIGN KEY(company_id,base_unit_id) REFERENCES unit
);
CREATE UNIQUE INDEX sku_ci ON item(company_id,lower(btrim(sku)));
CREATE TABLE item_unit (
  company_id uuid, item_id uuid, unit_id uuid,
  measured boolean NOT NULL, factor numeric(24,9),
  PRIMARY KEY(company_id,item_id,unit_id),
  FOREIGN KEY(company_id,item_id) REFERENCES item,
  FOREIGN KEY(company_id,unit_id) REFERENCES unit,
  CHECK((measured AND factor IS NULL) OR
    (NOT measured AND factor IS NOT NULL AND factor>0 AND factor<'Infinity'))
);
CREATE TABLE barcode (
  company_id uuid, code text, item_id uuid NOT NULL, unit_id uuid NOT NULL,
  PRIMARY KEY(company_id,code), FOREIGN KEY(company_id,item_id) REFERENCES item,
  FOREIGN KEY(company_id,unit_id) REFERENCES unit
);
CREATE TABLE party (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  name text NOT NULL, customer boolean NOT NULL, supplier boolean NOT NULL,
  gstin text, credit_days int CHECK(credit_days>=0), version bigint NOT NULL DEFAULT 1,
  archived_at timestamptz, PRIMARY KEY(company_id,id), CHECK(customer OR supplier)
);
CREATE TABLE employee (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  code text NOT NULL, name text NOT NULL, department text, inactive_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,code)
);
CREATE TABLE warehouse (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  code text NOT NULL, name text NOT NULL, archived_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,code)
);
-- A sellable bin and its inspection hold are separate locations.
CREATE TABLE location (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  code text NOT NULL, bucket text NOT NULL CHECK(bucket IN
    ('sellable','hold','transit','vendor','employee','job','maintenance','scrap')),
  warehouse_id uuid, party_id uuid, employee_id uuid,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,code),
  FOREIGN KEY(company_id,warehouse_id) REFERENCES warehouse,
  FOREIGN KEY(company_id,party_id) REFERENCES party,
  FOREIGN KEY(company_id,employee_id) REFERENCES employee,
  CHECK(bucket NOT IN ('sellable','hold') OR warehouse_id IS NOT NULL),
  CHECK(bucket<>'vendor' OR party_id IS NOT NULL),
  CHECK(bucket<>'employee' OR employee_id IS NOT NULL)
);
CREATE TABLE stock_key (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), item_id uuid NOT NULL,
  mode text NOT NULL CHECK(mode IN ('none','lot','serial')), code text NOT NULL,
  expires_on date, blocked boolean NOT NULL DEFAULT false,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,item_id,code),
  UNIQUE(company_id,item_id,id),
  FOREIGN KEY(company_id,item_id) REFERENCES item,
  CHECK((mode='none' AND code='') OR (mode<>'none' AND btrim(code)<>''))
);
CREATE TABLE item_cost (
  company_id uuid, item_id uuid, owned numeric(24,6) NOT NULL DEFAULT 0,
  carrying numeric(30,6) NOT NULL DEFAULT 0,
  PRIMARY KEY(company_id,item_id), FOREIGN KEY(company_id,item_id) REFERENCES item,
  CHECK(owned>=0 AND owned<'Infinity' AND carrying>=0 AND carrying<'Infinity'),
  CHECK(owned>0 OR carrying=0)
);
CREATE TABLE balance (
  company_id uuid, key_id uuid, location_id uuid,
  qty numeric(24,6) NOT NULL DEFAULT 0, reserved numeric(24,6) NOT NULL DEFAULT 0,
  version bigint NOT NULL DEFAULT 0, PRIMARY KEY(company_id,key_id,location_id),
  FOREIGN KEY(company_id,key_id) REFERENCES stock_key,
  FOREIGN KEY(company_id,location_id) REFERENCES location,
  CHECK(qty<'Infinity' AND reserved>=0 AND reserved<=qty)
);
CREATE INDEX by_location ON balance(company_id,location_id,key_id) WHERE qty>0;
CREATE TABLE doc_counter (
  company_id uuid REFERENCES company, series text, fiscal_start int,
  last_no bigint NOT NULL CHECK(last_no>0), PRIMARY KEY(company_id,series,fiscal_start)
);
CREATE TABLE document (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(),
  kind text NOT NULL, state text NOT NULL CHECK(state IN
   ('draft','confirmed','partial','posted','closed','cancelled','reversed')),
  number text, business_date date NOT NULL, party_id uuid, external_ref text,
  source_cmd uuid, reverses_id uuid, version bigint NOT NULL DEFAULT 1,
  snapshot jsonb NOT NULL DEFAULT '{}', posted_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,number), UNIQUE(company_id,reverses_id),
  FOREIGN KEY(company_id,party_id) REFERENCES party,
  FOREIGN KEY(company_id,source_cmd) REFERENCES command_receipt,
  FOREIGN KEY(company_id,reverses_id) REFERENCES document,
  CHECK(reverses_id IS DISTINCT FROM id),
  CHECK(state NOT IN ('posted','reversed') OR (posted_at IS NOT NULL AND number IS NOT NULL))
);
CREATE INDEX doc_register ON document(company_id,kind,business_date DESC,id);
CREATE UNIQUE INDEX supplier_ref ON document(company_id,party_id,kind,lower(btrim(external_ref)))
 WHERE kind IN ('purchase_bill','grn') AND external_ref IS NOT NULL AND state<>'cancelled';
CREATE TABLE doc_line (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), doc_id uuid NOT NULL,
  pos int NOT NULL CHECK(pos>0), item_id uuid NOT NULL, unit_id uuid NOT NULL,
  entered numeric(24,6) NOT NULL, base_qty numeric(24,6) NOT NULL,
  factor numeric(24,9), rate numeric(24,6), net numeric(24,2), tax numeric(24,2),
  detail jsonb NOT NULL DEFAULT '{}',
  PRIMARY KEY(company_id,id), UNIQUE(company_id,doc_id,pos), UNIQUE(company_id,id,item_id),
  FOREIGN KEY(company_id,doc_id) REFERENCES document,
  FOREIGN KEY(company_id,item_id) REFERENCES item,
  FOREIGN KEY(company_id,unit_id) REFERENCES unit,
  CHECK(entered>0 AND entered<'Infinity' AND base_qty>0 AND base_qty<'Infinity')
);
CREATE TABLE line_link (
  company_id uuid, from_line uuid, to_line uuid, relation text,
  applied_qty numeric(24,6) NOT NULL CHECK(applied_qty>0 AND applied_qty<'Infinity'),
  PRIMARY KEY(company_id,from_line,to_line,relation),
  FOREIGN KEY(company_id,from_line) REFERENCES doc_line,
  FOREIGN KEY(company_id,to_line) REFERENCES doc_line, CHECK(from_line<>to_line)
);
CREATE INDEX link_back ON line_link(company_id,to_line);
CREATE TABLE reservation (
  company_id uuid, line_id uuid, item_id uuid NOT NULL, key_id uuid, location_id uuid,
  qty numeric(24,6) NOT NULL CHECK(qty>0 AND qty<'Infinity'),
  PRIMARY KEY(company_id,line_id,key_id,location_id),
  FOREIGN KEY(company_id,line_id,item_id) REFERENCES doc_line(company_id,id,item_id),
  FOREIGN KEY(company_id,item_id,key_id) REFERENCES stock_key(company_id,item_id,id),
  FOREIGN KEY(company_id,key_id,location_id) REFERENCES balance
);
CREATE TABLE movement (
  company_id uuid, rev bigint, leg int CHECK(leg>0),
  line_id uuid NOT NULL, item_id uuid NOT NULL, key_id uuid NOT NULL, location_id uuid NOT NULL,
  delta numeric(24,6) NOT NULL, value_delta numeric(30,6) NOT NULL,
  PRIMARY KEY(company_id,rev,leg),
  FOREIGN KEY(company_id,rev) REFERENCES change_set DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY(company_id,line_id,item_id) REFERENCES doc_line(company_id,id,item_id),
  FOREIGN KEY(company_id,item_id,key_id) REFERENCES stock_key(company_id,item_id,id),
  FOREIGN KEY(company_id,key_id,location_id) REFERENCES balance,
  CHECK(delta<>0 AND abs(delta)<'Infinity' AND abs(value_delta)<'Infinity')
);
CREATE INDEX stock_history ON movement(company_id,item_id,rev,leg);
CREATE INDEX line_history ON movement(company_id,line_id);
-- Keep immutable change headers. Prune only the sync payload via a separate store below.
CREATE TABLE sync_payload (
  company_id uuid, rev bigint, changes jsonb NOT NULL CHECK(jsonb_typeof(changes)='array'),
  PRIMARY KEY(company_id,rev), FOREIGN KEY(company_id,rev) REFERENCES change_set
);

-- A positive original amount, with direction defined by side.
CREATE TABLE open_amount (
  company_id uuid, doc_id uuid, party_id uuid NOT NULL,
  side text NOT NULL CHECK(side IN ('AR','AP','customer_credit','supplier_credit')),
  amount numeric(22,2) NOT NULL CHECK(amount>0 AND amount<'Infinity'), due_on date,
  PRIMARY KEY(company_id,doc_id), UNIQUE(company_id,doc_id,party_id),
  FOREIGN KEY(company_id,doc_id) REFERENCES document,
  FOREIGN KEY(company_id,party_id) REFERENCES party
);
CREATE TABLE allocation (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), party_id uuid NOT NULL,
  debit_doc uuid NOT NULL, credit_doc uuid NOT NULL, settlement_doc uuid NOT NULL,
  amount numeric(22,2) NOT NULL CHECK(amount>0 AND amount<'Infinity'),
  voids uuid, PRIMARY KEY(company_id,id), UNIQUE(company_id,voids),
  FOREIGN KEY(company_id,debit_doc,party_id) REFERENCES open_amount(company_id,doc_id,party_id),
  FOREIGN KEY(company_id,credit_doc,party_id) REFERENCES open_amount(company_id,doc_id,party_id),
  FOREIGN KEY(company_id,settlement_doc) REFERENCES document,
  FOREIGN KEY(company_id,voids) REFERENCES allocation, CHECK(debit_doc<>credit_doc)
);
CREATE INDEX alloc_debit ON allocation(company_id,debit_doc);
CREATE INDEX alloc_credit ON allocation(company_id,credit_doc);
CREATE TABLE recipe (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), output_item uuid NOT NULL,
  revision int NOT NULL, yield_qty numeric(24,6) NOT NULL CHECK(yield_qty>0),
  activated_at timestamptz, retired_at timestamptz, PRIMARY KEY(company_id,id),
  UNIQUE(company_id,output_item,revision),
  FOREIGN KEY(company_id,output_item) REFERENCES item
);
CREATE UNIQUE INDEX live_recipe ON recipe(company_id,output_item)
  WHERE activated_at IS NOT NULL AND retired_at IS NULL;
CREATE TABLE ingredient (
  company_id uuid, recipe_id uuid, item_id uuid, qty numeric(24,6) NOT NULL CHECK(qty>0),
  PRIMARY KEY(company_id,recipe_id,item_id),
  FOREIGN KEY(company_id,recipe_id) REFERENCES recipe,
  FOREIGN KEY(company_id,item_id) REFERENCES item
);
CREATE TABLE production_run (
  company_id uuid, id uuid DEFAULT gen_random_uuid(), order_doc uuid NOT NULL,
  recipe_id uuid NOT NULL, run_no int NOT NULL, closed_at timestamptz,
  PRIMARY KEY(company_id,id), UNIQUE(company_id,order_doc,run_no),
  FOREIGN KEY(company_id,order_doc) REFERENCES document,
  FOREIGN KEY(company_id,recipe_id) REFERENCES recipe
);
CREATE TABLE wip_entry (
  company_id uuid, run_id uuid, doc_id uuid, kind text, delta numeric(30,6) NOT NULL,
  PRIMARY KEY(company_id,run_id,doc_id,kind),
  FOREIGN KEY(company_id,run_id) REFERENCES production_run,
  FOREIGN KEY(company_id,doc_id) REFERENCES document
);
CREATE TABLE processing_return (
  company_id uuid, outward_line uuid, inward_doc uuid,
  processed_eq numeric(24,6) NOT NULL, unused numeric(24,6) NOT NULL,
  scrap numeric(24,6) NOT NULL, loss numeric(24,6) NOT NULL,
  PRIMARY KEY(company_id,outward_line,inward_doc),
  FOREIGN KEY(company_id,outward_line) REFERENCES doc_line,
  FOREIGN KEY(company_id,inward_doc) REFERENCES document,
  CHECK(least(processed_eq,unused,scrap,loss)>=0)
);
CREATE TABLE asset (
  company_id uuid, key_id uuid, tag text NOT NULL, next_service date, retired_at timestamptz,
  PRIMARY KEY(company_id,key_id), UNIQUE(company_id,tag),
  FOREIGN KEY(company_id,key_id) REFERENCES stock_key
);
CREATE TABLE checkout (
  company_id uuid, issue_doc uuid, key_id uuid, employee_id uuid NOT NULL,
  due_on date NOT NULL, return_doc uuid, PRIMARY KEY(company_id,issue_doc,key_id),
  FOREIGN KEY(company_id,issue_doc) REFERENCES document,
  FOREIGN KEY(company_id,return_doc) REFERENCES document,
  FOREIGN KEY(company_id,key_id) REFERENCES asset,
  FOREIGN KEY(company_id,employee_id) REFERENCES employee
);
CREATE UNIQUE INDEX one_checkout ON checkout(company_id,key_id) WHERE return_doc IS NULL;
CREATE TABLE subscription (
  company_id uuid PRIMARY KEY REFERENCES company, provider_ref text UNIQUE,
  state text NOT NULL, paid_until timestamptz, grace_until timestamptz,
  limits jsonb NOT NULL, version bigint NOT NULL DEFAULT 1
);
CREATE TABLE payment_event (
  company_id uuid REFERENCES company, provider text, event_id text,
  received_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL,
  PRIMARY KEY(company_id,provider,event_id), UNIQUE(provider,event_id)
);
CREATE TABLE file_ref (
  company_id uuid REFERENCES company, id uuid DEFAULT gen_random_uuid(), doc_id uuid,
  object_key text NOT NULL, mime text NOT NULL, size_bytes bigint NOT NULL CHECK(size_bytes>=0),
  digest text NOT NULL, scan_status text NOT NULL, PRIMARY KEY(company_id,id),
  UNIQUE(company_id,object_key), FOREIGN KEY(company_id,doc_id) REFERENCES document
);

-- Treat tenant context as server-provided. No role or application grants by default.
CREATE FUNCTION tenant() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.company_id',true),'')::uuid $$;
ALTER TABLE company ENABLE ROW LEVEL SECURITY;
ALTER TABLE company FORCE ROW LEVEL SECURITY;
CREATE POLICY company_scope ON company USING(id=inv.tenant()) WITH CHECK(id=inv.tenant());
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
    WHERE table_schema='inv' AND column_name='company_id'
  LOOP
    EXECUTE format('ALTER TABLE inv.%I ENABLE ROW LEVEL SECURITY',t.table_name);
    EXECUTE format('ALTER TABLE inv.%I FORCE ROW LEVEL SECURITY',t.table_name);
    EXECUTE format('CREATE POLICY scope ON inv.%I USING(company_id=inv.tenant()) WITH CHECK(company_id=inv.tenant())',t.table_name);
  END LOOP;
END $$;
CREATE FUNCTION refuse_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'append-only relation %',TG_TABLE_NAME; END $$;
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['movement','change_set','command_receipt','audit_event','wip_entry','allocation']
  LOOP
    EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON inv.%I
                    FOR EACH ROW EXECUTE FUNCTION inv.refuse_mutation()',tbl);
  END LOOP;
END $$;
REVOKE ALL ON SCHEMA inv FROM PUBLIC;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA inv FROM PUBLIC;
COMMIT;
