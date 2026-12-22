import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";
import {
  FACTORY_CATEGORIES,
  FACTORY_PRODUCTS,
  FACTORY_PRODUCT_SKUS,
} from "@/database/seed-data/factory-products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const postSchema = z.strictObject({
  action: z.enum(["enable", "disable"]),
});

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;
  try {
    const count = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM inv.item WHERE company_id = $1 AND sku = ANY($2::text[]) AND archived_at IS NULL",
        [auth.session.companyId, FACTORY_PRODUCT_SKUS],
      );
      return res.rows[0]?.n ?? 0;
    });
    return NextResponse.json({ ok: true, enabled: count > 0, count });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(req, postSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const companyId = auth.session.companyId;
    const result = await runInTenantTx(auth.pool, companyId, async (client) => {
      if (parsed.data.action === "enable") {
        // Ensure a base unit exists
        let unitId = (
          await client.query<{ id: string }>(
            "SELECT id FROM inv.unit WHERE company_id = $1 ORDER BY symbol ASC LIMIT 1",
            [companyId],
          )
        ).rows[0]?.id;

        if (!unitId) {
          unitId = (
            await client.query<{ id: string }>(
              "INSERT INTO inv.unit (company_id, symbol, places) VALUES ($1, 'nos', 0) ON CONFLICT (company_id, symbol) DO UPDATE SET symbol = EXCLUDED.symbol RETURNING id",
              [companyId],
            )
          ).rows[0]!.id;
        }

        // Seed the 10 real categories from factory-products.csv
        for (const categoryName of FACTORY_CATEGORIES) {
          await client.query(
            `INSERT INTO inv.category (company_id, name)
             SELECT $1, $2
             WHERE NOT EXISTS (
               SELECT 1 FROM inv.category WHERE company_id = $1 AND lower(btrim(name)) = lower(btrim($2))
             )`,
            [companyId, categoryName],
          );
        }

        // Bulk insert all 100 real factory products (F001-F100)
        const skus = FACTORY_PRODUCTS.map((p) => p.id);
        const names = FACTORY_PRODUCTS.map((p) => p.name);
        const kinds = FACTORY_PRODUCTS.map((p) =>
          p.category === "Workplace safety" || p.category === "Inspection and maintenance"
            ? "tool"
            : p.category === "Machine tools"
              ? "finished"
              : "raw",
        );
        const specs = FACTORY_PRODUCTS.map((p) =>
          JSON.stringify({
            category: p.category,
            specification: p.spec,
            typicalUse: p.use,
            checkBeforePurchase: p.check,
          }),
        );

        const itemsRes = await client.query(
          `INSERT INTO inv.item (company_id, sku, name, kind, base_unit_id, tracking, specs)
           SELECT $1, u.sku, u.name, u.kind, $2, 'none', u.specs::jsonb
           FROM unnest($3::text[], $4::text[], $5::text[], $6::text[]) AS u(sku, name, kind, specs)
           ON CONFLICT DO NOTHING`,
          [companyId, unitId, skus, names, kinds, specs],
        );

        const total = await client.query<{ n: number }>(
          "SELECT count(*)::int AS n FROM inv.item WHERE company_id = $1 AND sku = ANY($2::text[]) AND archived_at IS NULL",
          [companyId, FACTORY_PRODUCT_SKUS],
        );
        return { enabled: true, insertedItems: itemsRes.rowCount ?? 0, count: total.rows[0]?.n ?? 0 };
      }

      // Disable: remove only the F001-F100 factory-products items
      const delItems = await client.query(
        "DELETE FROM inv.item WHERE company_id = $1 AND sku = ANY($2::text[])",
        [companyId, FACTORY_PRODUCT_SKUS],
      );
      return { enabled: false, removedItems: delItems.rowCount ?? 0, count: 0 };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
