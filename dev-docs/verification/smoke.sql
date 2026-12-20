BEGIN;
SET LOCAL search_path=inv,pg_catalog;
DO $$
DECLARE
  a uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); dev uuid:=gen_random_uuid();
  u uuid:=gen_random_uuid(); i uuid:=gen_random_uuid(); w uuid:=gen_random_uuid();
  k uuid:=gen_random_uuid(); loc uuid:=gen_random_uuid(); request_id uuid:=gen_random_uuid();
  r jsonb; replay jsonb; result2 jsonb; d date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  PERFORM set_config('app.company_id',c::text,true);
  INSERT INTO principal(id,auth_subject) VALUES(a,a::text);
  INSERT INTO company(id,owner_id,legal_name) VALUES(c,a,'Fixture');
  INSERT INTO stream(company_id) VALUES(c);
  INSERT INTO device(company_id,id,actor_id,epoch,label) VALUES(c,dev,a,1,'Fixture');
  INSERT INTO unit VALUES(c,u,'kg',3);
  INSERT INTO item(company_id,id,sku,name,kind,base_unit_id) VALUES(c,i,'OIL','Oil','consumable',u);
  INSERT INTO item_cost(company_id,item_id) VALUES(c,i);
  INSERT INTO stock_key(company_id,id,item_id,mode,code) VALUES(c,k,i,'none','');
  INSERT INTO warehouse(company_id,id,code,name) VALUES(c,w,'A','Main');
  INSERT INTO location(company_id,id,code,bucket,warehouse_id) VALUES(c,loc,'A1','sellable',w);
  r:=quick_v1(a,dev,request_id,'other_in',i,loc,1,60,d,'opening test',1);
  replay:=quick_v1(a,dev,request_id,'other_in',i,loc,1,60,d,'opening test',1);
  result2:=quick_v1(a,dev,gen_random_uuid(),'consume',i,loc,2,NULL,d,'workshop',1);
  IF r->>'status' IS DISTINCT FROM 'applied' OR r IS DISTINCT FROM replay
    OR result2->>'code' IS DISTINCT FROM 'INSUFFICIENT_AVAILABLE'
    OR (SELECT count(*) FROM movement WHERE company_id=c)<>1
    OR (SELECT head FROM stream WHERE company_id=c)<>1 THEN
    RAISE EXCEPTION 'Quick-entry smoke test failed';
  END IF;
END $$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
