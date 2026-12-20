import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ ok: true, results: [] });
  const pattern = `%${q}%`;

  try {
    const results = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const [items, parties, docs] = await Promise.all([
        client.query<{ id: string; sku: string; name: string; kind: string }>(
          `SELECT i.id, i.sku, i.name, i.kind
           FROM inv.item i
           LEFT JOIN inv.barcode b ON b.company_id = i.company_id AND b.item_id = i.id
           WHERE i.company_id = $1 AND i.archived_at IS NULL
             AND (i.sku ILIKE $2 OR i.name ILIKE $2 OR b.code ILIKE $2)
           GROUP BY i.id
           ORDER BY i.name ASC LIMIT 8`,
          [auth.session.companyId, pattern],
        ),
        client.query<{ id: string; name: string; customer: boolean; supplier: boolean; gstin: string | null }>(
          `SELECT id, name, customer, supplier, gstin
           FROM inv.party
           WHERE company_id = $1 AND archived_at IS NULL
             AND (name ILIKE $2 OR coalesce(gstin,'') ILIKE $2 OR coalesce(code,'') ILIKE $2)
           ORDER BY name ASC LIMIT 6`,
          [auth.session.companyId, pattern],
        ),
        client.query<{ id: string; kind: string; number: string | null; state: string; business_date: string }>(
          `SELECT id, kind, number, state, business_date::text
           FROM inv.document
           WHERE company_id = $1
             AND (coalesce(number,'') ILIKE $2 OR coalesce(external_ref,'') ILIKE $2)
           ORDER BY business_date DESC LIMIT 6`,
          [auth.session.companyId, pattern],
        ),
      ]);

      const docRoute = (kind: string) => {
        if (kind.startsWith("po")) return "/app/p01-order";
        if (kind.startsWith("grn")) return "/app/p02-receive";
        if (kind.startsWith("purchase_bill")) return "/app/p04-bill";
        if (kind.startsWith("quote")) return "/app/s01-quote";
        if (kind.startsWith("sale_order")) return "/app/s02-order";
        if (kind.startsWith("dispatch")) return "/app/s05-dispatch";
        if (kind.startsWith("invoice") || kind === "sell_now") return "/app/s06-invoice";
        if (kind.includes("work")) return "/app/w02-work-order";
        if (kind.includes("job")) return "/app/j01-outward";
        return "/app/i02-history";
      };

      return [
        ...items.rows.map((i) => ({
          type: "item",
          id: i.id,
          title: `${i.name} (${i.sku})`,
          subtitle: `Type: ${i.kind}`,
          href: `/app/i01-balances?q=${encodeURIComponent(i.sku)}`,
        })),
        ...parties.rows.map((p) => ({
          type: p.customer && p.supplier ? "party" : p.customer ? "customer" : "supplier",
          id: p.id,
          title: p.name,
          subtitle: p.gstin ? `GSTIN: ${p.gstin}` : "Contact record",
          href: `/app/f03-statement?partyId=${p.id}`,
        })),
        ...docs.rows.map((d) => ({
          type: "doc",
          id: d.id,
          title: d.number ?? `${d.kind} (draft)`,
          subtitle: `${d.kind} · ${d.state} · ${d.business_date}`,
          href: docRoute(d.kind),
        })),
      ];
    });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    return handleApiError(err);
  }
}
