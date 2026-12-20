import { z } from "zod";
import { id, name, check, version, one, endpoint } from "./core";
export const occupancy = `select w.*,
(select count(*)::int from inv.location l where l.company_id=w.company_id and l.warehouse_id=w.id and (l.frozen_by_count_id is not null or exists(select from inv.balance b where b.company_id=l.company_id and b.location_id=l.id and b.qty>0))) occupied,
(select count(*)::int from inv.document d where d.company_id=w.company_id and d.kind='transfer_out' and d.state in ('partial','confirmed','draft') and exists(select from inv.location l where l.company_id=w.company_id and l.warehouse_id=w.id and l.id::text in (d.snapshot->>'fromLocationId',d.snapshot->>'toLocationId'))) pending
from inv.warehouse w where w.company_id=$1 and w.archived_at is null`;
export const locations = endpoint(
  "locations.v1",
  z.discriminatedUnion("action", [
    z.strictObject({
      action: z.literal("warehouse"),
      name,
      code: name,
      address: name.nullish(),
      isDefault: z.boolean(),
    }),
    z.strictObject({ action: z.literal("close"), warehouseId: id }),
    z.strictObject({
      action: z.literal("bin"),
      warehouseId: id,
      binCode: name,
      zone: name.nullish(),
      rack: name.nullish(),
      shelf: name.nullish(),
    }),
  ]),
  async (c, d) => {
    const { db, co } = c;
    if (d.action === "warehouse") {
      const quota = await one(
        c,
        "select (limits->>'warehouses')::int>(select count(*) from inv.warehouse where company_id=$1 and archived_at is null) allowed from inv.subscription where company_id=$1",
      );
      check(quota.allowed, "Warehouse limit reached");
      if (d.isDefault)
        await db.query(
          "update inv.warehouse set is_default=false,version=version+1 where company_id=$1 and is_default",
          [co],
        );
      const w = await one(
        c,
        "insert into inv.warehouse(company_id,name,code,address,is_default) values($1,$2,$3,$4,$5) returning id",
        d.name,
        d.code.toUpperCase(),
        d.address,
        d.isDefault,
      );
      for (const bucket of ["sellable", "hold", "transit"])
        await db.query(
          "insert into inv.location(company_id,code,bucket,warehouse_id,name) values($1,$2,$3,$4,$5)",
          [
            co,
            d.code.toUpperCase() + "-" + bucket.toUpperCase(),
            bucket,
            w.id,
            d.name + " " + bucket,
          ],
        );
      return { id: w.id };
    }
    const w = await one(c, occupancy + " and w.id=$2 for update of w", d.warehouseId);
    version(c, w.version);
    if (d.action === "close") {
      check(
        !w.is_default && !w.occupied && !w.pending,
        "Change the default, clear balances, counts and transfers before closing",
      );
      await db.query(
        "update inv.location set archived_at=now() where company_id=$1 and warehouse_id=$2",
        [co, w.id],
      );
      await db.query(
        "update inv.warehouse set archived_at=now(),version=version+1 where company_id=$1 and id=$2",
        [co, w.id],
      );
      return { id: w.id };
    }
    await db.query("update inv.warehouse set version=version+1 where company_id=$1 and id=$2", [
      co,
      w.id,
    ]);
    return {
      id: (
        await one(
          c,
          "insert into inv.location(company_id,warehouse_id,code,name,bucket,zone,rack,shelf,bin_code) values($1,$2,$3,$4,'sellable',$5,$6,$7,$4) returning id",
          w.id,
          w.code + "-" + d.binCode,
          d.binCode,
          d.zone,
          d.rack,
          d.shelf,
        )
      ).id,
    };
  },
);
