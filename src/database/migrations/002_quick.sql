-- Narrow demonstration of I03 and consumable I04. One base-unit line.
-- Run in a READ COMMITTED transaction using trusted server identity.
CREATE FUNCTION inv.quick_v1(
  actor uuid, dev uuid, cmd uuid, action text, item uuid, loc uuid,
  q numeric, price numeric, day date, reason text, expected_item bigint
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER
SET search_path=pg_catalog,inv AS $$
DECLARE
  co uuid := inv.tenant(); org company%ROWTYPE; prev command_receipt%ROWTYPE;
  k uuid; u uuid; places_n int; have numeric; held numeric; old_q numeric; old_v numeric;
  h text; rev_n bigint; fy int; d uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  signed_q numeric; signed_v numeric; n bigint; num text; res jsonb; problem text;
BEGIN
  SELECT * INTO org FROM company WHERE id=co AND owner_id=actor FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'access denied' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM device WHERE company_id=co AND id=dev AND actor_id=actor
    AND epoch=org.access_epoch AND revoked_at IS NULL FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'device denied' USING ERRCODE='42501'; END IF;
  -- The common lock also orders all writes to this company's cursor.
  PERFORM 1 FROM stream WHERE company_id=co FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'stream missing'; END IF;
  h:=encode(sha256(convert_to(jsonb_build_array('quick.v1',dev,actor,action,item,loc,
    trim_scale(q),trim_scale(price),day-date '2000-01-01',reason,expected_item)::text,'UTF8')),'hex');
  SELECT * INTO prev FROM command_receipt WHERE company_id=co AND id=cmd;
  IF FOUND THEN
    IF prev.payload_hash<>h THEN RAISE EXCEPTION 'ID_REUSED' USING ERRCODE='22023'; END IF;
    RETURN prev.result;
  END IF;
  IF NOT org.write_enabled THEN RAISE EXCEPTION 'read only' USING ERRCODE='42501'; END IF;
  IF cmd IS NULL OR action IS NULL OR action NOT IN ('other_in','consume')
    OR q IS NULL OR q<=0 OR q>=1e15 OR q<>round(q,6) OR day IS NULL
    OR NOT isfinite(day) OR nullif(btrim(reason),'') IS NULL OR length(reason)>500
    OR (action='consume' AND price IS NOT NULL)
    OR (action='other_in' AND (price IS NULL OR price<0 OR price>=1e9 OR price<>round(price,6)))
    THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT sk.id,i.base_unit_id,un.places INTO k,u,places_n
    FROM item i JOIN stock_key sk ON (sk.company_id,sk.item_id)=(i.company_id,i.id)
    JOIN unit un ON (un.company_id,un.id)=(i.company_id,i.base_unit_id)
    WHERE i.company_id=co AND i.id=quick_v1.item AND i.version=expected_item
      AND i.archived_at IS NULL AND i.kind='consumable' AND i.tracking='none'
      AND sk.mode='none' AND NOT sk.blocked;
  IF NOT FOUND THEN problem:='ITEM_CHANGED';
  ELSIF q<>round(q,places_n) THEN problem:='UNIT_PRECISION';
  ELSIF day<=org.lock_through OR day>(now() AT TIME ZONE org.timezone)::date
    THEN problem:='PERIOD_INVALID';
  ELSIF NOT EXISTS(SELECT 1 FROM location x JOIN warehouse w ON
      (w.company_id,w.id)=(x.company_id,x.warehouse_id)
      WHERE x.company_id=co AND x.id=loc AND x.bucket='sellable' AND w.archived_at IS NULL)
    THEN problem:='LOCATION_CHANGED';
  END IF;
  IF problem IS NULL THEN
    -- Provision item_cost with the item. No empty balance is required before first receipt.
    SELECT owned,carrying INTO STRICT old_q,old_v FROM item_cost
      WHERE company_id=co AND item_id=quick_v1.item FOR UPDATE;
    SELECT qty,reserved INTO have,held FROM balance
      WHERE company_id=co AND key_id=k AND location_id=loc FOR UPDATE;
    have:=coalesce(have,0); held:=coalesce(held,0);
    IF action='consume' AND have-held<q THEN problem:='INSUFFICIENT_AVAILABLE'; END IF;
  END IF;
  IF problem IS NOT NULL THEN
    res:=jsonb_build_object('status','conflict','code',problem,'available',(have-held)::text);
    INSERT INTO command_receipt(company_id,id,device_id,actor_id,payload_hash,kind,outcome,result)
      VALUES(co,cmd,dev,actor,h,action,'conflict',res);
    RETURN res;
  END IF;
  signed_q:=CASE WHEN action='consume' THEN -q ELSE q END;
  signed_v:=CASE WHEN action='other_in' THEN round(price*q,6)
                 WHEN q=old_q THEN -old_v ELSE -round(old_v*q/old_q,6) END;
  UPDATE stream SET head=head+1 WHERE company_id=co RETURNING head INTO rev_n;
  fy:=extract(year FROM day-interval '3 months')::int;
  INSERT INTO doc_counter VALUES(co,action,fy,1)
    ON CONFLICT(company_id,series,fiscal_start) DO UPDATE SET last_no=doc_counter.last_no+1
    RETURNING last_no INTO n;
  num:=upper(action)||'/'||fy||'/'||n;
  res:=jsonb_build_object('status','applied','documentId',d,'number',num,
                          'rev',rev_n::text,'onHand',(have+signed_q)::text);
  INSERT INTO command_receipt(company_id,id,device_id,actor_id,payload_hash,kind,outcome,result)
    VALUES(co,cmd,dev,actor,h,action,'applied',res);
  INSERT INTO change_set(company_id,rev,command_id) VALUES(co,rev_n,cmd);
  INSERT INTO document(company_id,id,kind,state,number,business_date,source_cmd,snapshot,posted_at)
    VALUES(co,d,action,'posted',num,day,cmd,jsonb_build_object('reason',reason),clock_timestamp());
  INSERT INTO doc_line(company_id,id,doc_id,pos,item_id,unit_id,entered,base_qty,factor,rate)
    VALUES(co,l,d,1,item,u,q,q,1,price);
  INSERT INTO balance(company_id,key_id,location_id,qty,version) VALUES(co,k,loc,have+signed_q,1)
    ON CONFLICT(company_id,key_id,location_id)
    DO UPDATE SET qty=excluded.qty,version=balance.version+1;
  UPDATE item_cost SET owned=owned+signed_q,carrying=carrying+signed_v
    WHERE company_id=co AND item_id=quick_v1.item;
  INSERT INTO movement(company_id,rev,leg,line_id,item_id,key_id,location_id,delta,value_delta)
    VALUES(co,rev_n,1,l,item,k,loc,signed_q,signed_v);
  INSERT INTO audit_event(company_id,actor_id,command_id,action,subject,reason)
    VALUES(co,actor,cmd,action,d::text,quick_v1.reason);
  INSERT INTO sync_payload VALUES(co,rev_n,jsonb_build_array(
    jsonb_build_object('type','document','id',d),
    jsonb_build_object('type','stock','itemId',item,'locationId',loc,'keyId',k),
    jsonb_build_object('type','cost','itemId',item)));
  RETURN res;
END $$;
REVOKE EXECUTE ON FUNCTION inv.quick_v1(uuid,uuid,uuid,text,uuid,uuid,numeric,numeric,date,text,bigint) FROM PUBLIC;
