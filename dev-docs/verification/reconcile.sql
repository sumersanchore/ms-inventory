-- Run inside a tenant-scoped transaction. Zero rows expected.
WITH ledger AS (
  SELECT company_id,key_id,location_id,sum(delta) AS qty
  FROM inv.movement GROUP BY 1,2,3
), reserved AS (
  SELECT company_id,key_id,location_id,sum(qty) AS qty
  FROM inv.reservation GROUP BY 1,2,3
)
SELECT b.key_id,b.location_id,b.qty,b.reserved,
       coalesce(l.qty,0) AS journal_qty,coalesce(r.qty,0) AS allocated
FROM inv.balance b
LEFT JOIN ledger l USING(company_id,key_id,location_id)
LEFT JOIN reserved r USING(company_id,key_id,location_id)
WHERE b.qty<>coalesce(l.qty,0) OR b.reserved<>coalesce(r.qty,0);

WITH ledger AS (
  SELECT company_id,item_id,sum(delta) AS owned,sum(value_delta) AS carrying
  FROM inv.movement GROUP BY 1,2
)
SELECT company_id,item_id FROM inv.item_cost c
FULL JOIN ledger l USING(company_id,item_id)
WHERE coalesce(c.owned,0)<>coalesce(l.owned,0)
   OR coalesce(c.carrying,0)<>coalesce(l.carrying,0);
