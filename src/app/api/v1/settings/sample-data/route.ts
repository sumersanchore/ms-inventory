import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerCompany, runInTenantTx } from "@/server/auth";
import { handleApiError, parseJsonBody } from "@/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const postSchema = z.strictObject({
  action: z.enum(["clean"]),
});

/**
 * Sample data is now 100% local preview mode in the browser (never written to PostgreSQL).
 * This endpoint cleanly hides/archives all business data for the current company account
 * using only the least-privilege UPDATE/DELETE grants available to `inv_app`:
 * - Archives active items, contacts, categories, brands
 * - Deactivates employees
 * - Deletes barcodes & party addresses (where `inv_app` holds DELETE grant)
 * - Cancels open draft/confirmed/partial documents
 */
export async function POST(req: NextRequest) {
  const auth = await requireOwnerCompany(req, { requireWrite: true });
  if (!auth.ok) return auth.response;
  if (auth.session.isMember) {
    return NextResponse.json(
      { ok: false, code: "OWNER_ONLY", message: "Only the company owner can clean account data." },
      { status: 403 },
    );
  }

  const parsed = await parseJsonBody(req, postSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const companyId = auth.session.companyId;
    const summary = await runInTenantTx(auth.pool, companyId, async (client) => {
      // Remove barcodes and addresses (inv_app has DELETE grant on these)
      await client.query("DELETE FROM inv.barcode WHERE company_id = $1", [companyId]);
      await client.query("DELETE FROM inv.party_address WHERE company_id = $1", [companyId]);

      // Archive all active catalog & contact records
      const archivedItems = await client.query(
        "UPDATE inv.item SET archived_at = now() WHERE company_id = $1 AND archived_at IS NULL",
        [companyId],
      );
      const archivedParties = await client.query(
        "UPDATE inv.party SET archived_at = now() WHERE company_id = $1 AND archived_at IS NULL",
        [companyId],
      );
      await client.query(
        "UPDATE inv.category SET archived_at = now() WHERE company_id = $1 AND archived_at IS NULL",
        [companyId],
      );
      await client.query(
        "UPDATE inv.brand SET archived_at = now() WHERE company_id = $1 AND archived_at IS NULL",
        [companyId],
      );
      await client.query(
        "UPDATE inv.employee SET inactive_at = now() WHERE company_id = $1 AND inactive_at IS NULL",
        [companyId],
      );

      // Cancel open (non-closed, non-posted) documents
      const cancelledDocs = await client.query(
        `UPDATE inv.document
         SET state = 'cancelled'
         WHERE company_id = $1 AND state IN ('draft', 'confirmed', 'partial')`,
        [companyId],
      );

      return {
        archivedItems: archivedItems.rowCount ?? 0,
        archivedParties: archivedParties.rowCount ?? 0,
        cancelledDocs: cancelledDocs.rowCount ?? 0,
      };
    });

    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return handleApiError(err);
  }
}
