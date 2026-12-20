-- Phase 02 completion. Keep the two historical 005 files and their recorded versions unchanged.
ALTER TABLE inv.unit ADD COLUMN display_name text;
ALTER TABLE inv.item_profile ADD COLUMN tax_code text;
ALTER TABLE inv.party ADD COLUMN gst_status text NOT NULL DEFAULT 'unregistered';
ALTER TABLE inv.location ADD COLUMN zone text, ADD COLUMN rack text, ADD COLUMN shelf text, ADD COLUMN bin_code text;
CREATE UNIQUE INDEX bin_by_site ON inv.location(company_id, warehouse_id, lower(btrim(bin_code))) WHERE bin_code IS NOT NULL;
CREATE UNIQUE INDEX barcode_normalized ON inv.barcode(company_id,lower(btrim(code)));
CREATE UNIQUE INDEX variant_group_normalized ON inv.variant_group(company_id,lower(btrim(name)));
CREATE UNIQUE INDEX unit_normalized ON inv.unit(company_id,lower(btrim(symbol)));
ALTER TABLE inv.reorder_rule ADD CONSTRAINT reorder_above_trigger CHECK (target_level>reorder_level) NOT VALID;
ALTER TABLE inv.price_list ADD CONSTRAINT valid_price_dates CHECK(valid_to IS NULL OR valid_to>=valid_from) NOT VALID;
CREATE INDEX price_lookup ON inv.price_tier(company_id,item_id,unit_id,min_qty DESC);
ALTER TABLE inv.import_batch ADD COLUMN mapping_hash text, ADD COLUMN receipt jsonb;
CREATE TABLE inv.opening_source(
 company_id uuid NOT NULL, source_key text NOT NULL, document_id uuid NOT NULL,
 batch_id uuid, row_no int, PRIMARY KEY(company_id,source_key),
 FOREIGN KEY(company_id,document_id) REFERENCES inv.document,
 FOREIGN KEY(company_id,batch_id,row_no) REFERENCES inv.import_row,
 UNIQUE(company_id,batch_id,row_no),CHECK((batch_id IS NULL)=(row_no IS NULL))
);
ALTER TABLE inv.opening_source ENABLE ROW LEVEL SECURITY;
ALTER TABLE inv.opening_source FORCE ROW LEVEL SECURITY;
CREATE POLICY scope ON inv.opening_source USING(company_id=inv.tenant()) WITH CHECK(company_id=inv.tenant());
GRANT SELECT, INSERT ON inv.opening_source TO inv_app;
GRANT DELETE ON inv.barcode, inv.attribute_def, inv.party_address TO inv_app;
CREATE FUNCTION inv.protect_posted_item() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,inv AS $$
BEGIN
 IF (OLD.base_unit_id,OLD.tracking,OLD.kind='service') IS DISTINCT FROM (NEW.base_unit_id,NEW.tracking,NEW.kind='service')
 AND EXISTS(SELECT FROM inv.movement WHERE company_id=OLD.company_id AND item_id=OLD.id) THEN
 RAISE EXCEPTION 'Posted item basis is immutable' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER item_basis BEFORE UPDATE ON inv.item FOR EACH ROW EXECUTE FUNCTION inv.protect_posted_item();
