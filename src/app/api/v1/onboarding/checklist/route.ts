import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { bigintStringSchema } from "@/validations/common";
import { AppError, handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireOwnerCompany(req);
  if (!auth.ok) return auth.response;

  try {
    const result = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const settings = await client.query<{ checklist: Record<string, unknown>; version: string }>(
        "SELECT checklist, version::text FROM inv.company_settings WHERE company_id = $1",
        [auth.session.companyId],
      );
      const whCount = await client.query<{ c: string }>("SELECT count(*)::text AS c FROM inv.warehouse WHERE company_id = $1 AND archived_at IS NULL", [auth.session.companyId]);
      const itemCount = await client.query<{ c: string }>("SELECT count(*)::text AS c FROM inv.item WHERE company_id = $1 AND archived_at IS NULL", [auth.session.companyId]);
      const importResult = await client.query<{ done: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM inv.import_batch WHERE company_id = $1 AND state = 'committed') AS done",
        [auth.session.companyId],
      );
      const partyCount = await client.query<{ c: string }>("SELECT count(*)::text AS c FROM inv.party WHERE company_id = $1 AND archived_at IS NULL", [auth.session.companyId]);
      const openingCount = await client.query<{ c: string }>("SELECT count(*)::text AS c FROM inv.document WHERE company_id = $1 AND kind = 'opening' AND state = 'posted'", [auth.session.companyId]);
      const txCount = await client.query<{ c: string }>("SELECT count(*)::text AS c FROM inv.movement WHERE company_id = $1", [auth.session.companyId]);
      const taxRes = await client.query<{ tax_status: string; gstin: string | null }>("SELECT tax_status, gstin FROM inv.company_settings WHERE company_id = $1", [auth.session.companyId]);

      const skipped = (settings.rows[0]?.checklist?.skipped as string[] | undefined) ?? [];
      const tasks = [
        { key: "warehouse", label: "Confirm primary warehouse & locations", done: Number(whCount.rows[0]?.c ?? 0) > 0, href: "/app/m07-locations", required: true },
        { key: "items", label: "Add your first item", done: Number(itemCount.rows[0]?.c ?? 0) > 0, href: "/app/m01-item", required: true },
        { key: "import", label: "Import a spreadsheet", done: importResult.rows[0]?.done ?? false, href: "/app/m11-import", required: false },
        { key: "parties", label: "Add a supplier or customer contact", done: Number(partyCount.rows[0]?.c ?? 0) > 0, href: "/app/m08-parties", required: false },
        { key: "opening", label: "Post opening balances (or record first receipt)", done: Number(openingCount.rows[0]?.c ?? 0) > 0 || Number(txCount.rows[0]?.c ?? 0) > 0, href: "/app/m12-opening", required: false },
        { key: "tax", label: "Review tax & document numbering", done: taxRes.rows[0]?.tax_status === "unregistered" || Boolean(taxRes.rows[0]?.gstin), href: "/app/c03-tax", required: false },
      ].map((t) => ({ ...t, skipped: skipped.includes(t.key) }));

      return { tasks, version: settings.rows[0]?.version ?? "1" };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}

const optionalTask = z.enum(["import", "parties", "opening", "tax"]);
const patchSchema = z.union([
  z.strictObject({ version: bigintStringSchema, skipTask: optionalTask }),
  z.strictObject({ version: bigintStringSchema, unskipTask: optionalTask }),
]);

export async function PATCH(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const result = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const cur = await client.query<{ checklist: Record<string, unknown>; version: string }>(
        "SELECT checklist, version::text FROM inv.company_settings WHERE company_id = $1 FOR UPDATE",
        [auth.session.companyId],
      );
      const current = cur.rows[0];
      if (!current || current.version !== parsed.data.version) {
        throw new AppError("STALE_CHECKLIST", "The checklist changed. Refresh it and try again.", 409);
      }
      const prev = current.checklist;
      const skipped = new Set<string>(Array.isArray(prev.skipped) ? (prev.skipped as string[]) : []);
      if ("skipTask" in parsed.data) skipped.add(parsed.data.skipTask);
      else skipped.delete(parsed.data.unskipTask);
      const next = { ...prev, skipped: Array.from(skipped) };
      const upd = await client.query<{ version: string }>(
        "UPDATE inv.company_settings SET checklist = $2::jsonb, version = version + 1, updated_at = now() WHERE company_id = $1 RETURNING version::text",
        [auth.session.companyId, JSON.stringify(next)],
      );
      return { checklist: next, version: upd.rows[0]?.version ?? "1" };
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
