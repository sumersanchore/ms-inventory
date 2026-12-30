import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import { D, m2, newUuid, nextDocNumber } from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "finance", "view");
  if (!auth.ok) return auth.response;
  const partyId = req.nextUrl.searchParams.get("partyId") || null;

  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const payments = await client.query(
        `SELECT d.id, d.number, d.business_date::text, p.name AS party_name, pd.direction, pd.mode, pd.reference_no, pd.amount::text, pd.unallocated::text
         FROM inv.payment_detail pd
         JOIN inv.document d ON (d.company_id, d.id) = (pd.company_id, pd.doc_id)
         LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
         WHERE pd.company_id = $1 ORDER BY d.posted_at DESC NULLS LAST LIMIT 100`,
        [auth.session.companyId],
      );
      const expenses = await client.query(
        `SELECT d.id, d.number, d.business_date::text, d.snapshot, p.name AS party_name
         FROM inv.document d LEFT JOIN inv.party p ON (p.company_id, p.id) = (d.company_id, d.party_id)
         WHERE d.company_id = $1 AND d.kind = 'expense' ORDER BY d.business_date DESC LIMIT 100`,
        [auth.session.companyId],
      );
      const openAmounts = await client.query(
        `SELECT oa.doc_id, oa.party_id, p.name AS party_name, oa.side, oa.amount::text AS original_amount, oa.due_on::text,
                d.number AS doc_number, d.business_date::text,
                coalesce((
                  SELECT sum(a.amount) FROM inv.allocation a
                  WHERE a.company_id = oa.company_id
                    AND (a.debit_doc = oa.doc_id OR a.credit_doc = oa.doc_id)
                    AND a.voids IS NULL
                    AND NOT EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id)
                ), 0)::text AS settled_amount
         FROM inv.open_amount oa
         JOIN inv.document d ON (d.company_id, d.id) = (oa.company_id, oa.doc_id)
         JOIN inv.party p ON (p.company_id, p.id) = (oa.company_id, oa.party_id)
         WHERE oa.company_id = $1 AND ($2::uuid IS NULL OR oa.party_id = $2::uuid)
         ORDER BY d.business_date DESC`,
        [auth.session.companyId, partyId],
      );
      const allocations = await client.query(
        `SELECT a.id, a.party_id, a.debit_doc, a.credit_doc, a.amount::text, a.voids,
                dd.number AS debit_number, cd.number AS credit_number,
                EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id) AS is_voided
         FROM inv.allocation a
         JOIN inv.document dd ON (dd.company_id, dd.id) = (a.company_id, a.debit_doc)
         JOIN inv.document cd ON (cd.company_id, cd.id) = (a.company_id, a.credit_doc)
         WHERE a.company_id = $1 AND a.voids IS NULL
         ORDER BY a.id DESC LIMIT 100`,
        [auth.session.companyId],
      );
      return {
        payments: payments.rows,
        expenses: expenses.rows,
        openAmounts: openAmounts.rows.map((r: { original_amount: string; settled_amount: string } & Record<string, unknown>) => ({
          ...r,
          balance_due: m2(D(r.original_amount).minus(D(r.settled_amount))),
        })),
        allocations: allocations.rows,
      };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("payment"),
    partyId: z.string().uuid(),
    direction: z.enum(["in", "out"]),
    mode: z.enum(["cash", "bank_transfer", "cheque", "card", "upi", "other"]).default("bank_transfer"),
    amount: z.string(),
    referenceNo: z.string().max(80).optional(),
    targetDocId: z.string().uuid().optional().nullable(),
    allocations: z
      .array(
        z.strictObject({
          targetDocId: z.string().uuid(),
          amount: z.string(),
        }),
      )
      .optional(),
    notes: z.string().max(300).optional(),
  }),
  z.strictObject({
    action: z.literal("apply_credit"),
    partyId: z.string().uuid(),
    creditDocId: z.string().uuid(),
    targetDocId: z.string().uuid(),
    amount: z.string(),
  }),
  z.strictObject({
    action: z.literal("reverse_allocation"),
    allocationId: z.string().uuid(),
  }),
  z.strictObject({
    action: z.literal("expense"),
    partyId: z.string().uuid().optional().nullable(),
    category: z.string().trim().min(2).max(80),
    amount: z.string(),
    referenceNo: z.string().max(80).optional(),
    notes: z.string().max(300).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "finance", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const day = todayInTimezone();

      if (d.action === "payment") {
        const d_parsed_amt = D(d.amount);
        if (d_parsed_amt.lte(0)) throw new AppError("INVALID_AMOUNT", "Payment amount must be positive.", 400);
        const amt = d_parsed_amt;
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "payment", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, external_ref, snapshot, posted_at) VALUES ($1,$2,'payment','posted',$3,$4,$5,$6,$7::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId, d.referenceNo ?? null, JSON.stringify({ direction: d.direction, mode: d.mode, amount: m2(amt), notes: d.notes ?? "" })]);
        const creditSide = d.direction === "in" ? "customer_credit" : "supplier_credit";
        await client.query(`INSERT INTO inv.open_amount (company_id, doc_id, party_id, side, amount, due_on) VALUES ($1,$2,$3,$4,$5,$6)`, [auth.session.companyId, docId, d.partyId, creditSide, m2(amt), day]);

        let allocated = D(0);
        const expectedSide = d.direction === "in" ? "AR" : "AP";
        const allocTargets =
          d.allocations && d.allocations.length > 0
            ? d.allocations
            : d.targetDocId
              ? [{ targetDocId: d.targetDocId, amount: "" }]
              : [];

        for (const t of allocTargets) {
          const remainingPay = amt.minus(allocated);
          if (remainingPay.lte(0)) break;
          const oa = (await client.query<{ amount: string; side: string }>("SELECT amount::text, side FROM inv.open_amount WHERE company_id = $1 AND doc_id = $2 AND party_id = $3 FOR UPDATE", [auth.session.companyId, t.targetDocId, d.partyId])).rows[0];
          if (!oa) throw new AppError("OPEN_DOC_NOT_FOUND", "Target invoice/bill not found for this party.", 404);
          if (oa.side !== expectedSide) throw new AppError("SIDE_MISMATCH", `Cannot allocate ${d.direction === "in" ? "receipt" : "payout"} to a ${oa.side} document.`, 409);
          const already = D((await client.query<{ s: string }>(
            `SELECT coalesce(sum(a.amount), 0)::text AS s FROM inv.allocation a
             WHERE a.company_id = $1 AND a.debit_doc = $2 AND a.voids IS NULL
               AND NOT EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id)`,
            [auth.session.companyId, t.targetDocId],
          )).rows[0]?.s ?? "0");
          const due = D(oa.amount).minus(already);
          if (due.lte(0)) {
            if (allocTargets.length === 1) throw new AppError("ALREADY_SETTLED", "Target document has zero remaining balance.", 409);
            continue;
          }
          const reqAmt = t.amount ? D(t.amount) : due;
          if (reqAmt.lte(0)) continue;
          const apply = reqAmt.lt(due) ? (reqAmt.lt(remainingPay) ? reqAmt : remainingPay) : (due.lt(remainingPay) ? due : remainingPay);
          if (apply.gt(0)) {
            await client.query(`INSERT INTO inv.allocation (company_id, party_id, debit_doc, credit_doc, settlement_doc, amount) VALUES ($1,$2,$3,$4,$4,$5)`, [auth.session.companyId, d.partyId, t.targetDocId, docId, m2(apply)]);
            allocated = allocated.plus(apply);
          }
        }

        await client.query(`INSERT INTO inv.payment_detail (company_id, doc_id, direction, mode, reference_no, amount, unallocated, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [auth.session.companyId, docId, d.direction, d.mode, d.referenceNo ?? null, m2(amt), m2(amt.minus(allocated)), d.notes ?? null]);
        return { documentId: docId, number: num, allocated: m2(allocated), unallocated: m2(amt.minus(allocated)) };
      }

      if (d.action === "apply_credit") {
        const reqAmt = D(d.amount);
        if (reqAmt.lte(0)) throw new AppError("INVALID_AMOUNT", "Amount to apply must be positive.", 400);
        const credit = (await client.query<{ amount: string; side: string }>(
          "SELECT amount::text, side FROM inv.open_amount WHERE company_id = $1 AND doc_id = $2 AND party_id = $3 FOR UPDATE",
          [auth.session.companyId, d.creditDocId, d.partyId],
        )).rows[0];
        if (!credit || (credit.side !== "customer_credit" && credit.side !== "supplier_credit")) {
          throw new AppError("CREDIT_NOT_FOUND", "Unallocated credit or advance not found for this party.", 404);
        }
        const debit = (await client.query<{ amount: string; side: string }>(
          "SELECT amount::text, side FROM inv.open_amount WHERE company_id = $1 AND doc_id = $2 AND party_id = $3 FOR UPDATE",
          [auth.session.companyId, d.targetDocId, d.partyId],
        )).rows[0];
        if (!debit || (debit.side !== "AR" && debit.side !== "AP")) {
          throw new AppError("OPEN_DOC_NOT_FOUND", "Target invoice/bill not found for this party.", 404);
        }
        if ((credit.side === "customer_credit" && debit.side !== "AR") || (credit.side === "supplier_credit" && debit.side !== "AP")) {
          throw new AppError("SIDE_MISMATCH", "Credit and target document must belong to the same side (customer AR or vendor AP).", 409);
        }
        const creditUsed = D((await client.query<{ s: string }>(
          `SELECT coalesce(sum(a.amount), 0)::text AS s FROM inv.allocation a
           WHERE a.company_id = $1 AND a.credit_doc = $2 AND a.voids IS NULL
             AND NOT EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id)`,
          [auth.session.companyId, d.creditDocId],
        )).rows[0]?.s ?? "0");
        const debitSettled = D((await client.query<{ s: string }>(
          `SELECT coalesce(sum(a.amount), 0)::text AS s FROM inv.allocation a
           WHERE a.company_id = $1 AND a.debit_doc = $2 AND a.voids IS NULL
             AND NOT EXISTS (SELECT 1 FROM inv.allocation v WHERE v.company_id = a.company_id AND v.voids = a.id)`,
          [auth.session.companyId, d.targetDocId],
        )).rows[0]?.s ?? "0");
        const creditAvail = D(credit.amount).minus(creditUsed);
        const debitDue = D(debit.amount).minus(debitSettled);
        if (creditAvail.lte(0)) throw new AppError("NO_CREDIT_LEFT", "This credit/advance is already fully allocated.", 409);
        if (debitDue.lte(0)) throw new AppError("ALREADY_SETTLED", "Target document has zero remaining balance.", 409);
        if (reqAmt.gt(creditAvail)) throw new AppError("EXCEEDS_CREDIT", `Amount exceeds available credit (${m2(creditAvail)}).`, 409);
        if (reqAmt.gt(debitDue)) throw new AppError("EXCEEDS_DUE", `Amount exceeds document balance due (${m2(debitDue)}).`, 409);
        await client.query(
          `INSERT INTO inv.allocation (company_id, party_id, debit_doc, credit_doc, settlement_doc, amount)
           VALUES ($1,$2,$3,$4,$4,$5)`,
          [auth.session.companyId, d.partyId, d.targetDocId, d.creditDocId, m2(reqAmt)],
        );
        await client.query(
          "UPDATE inv.payment_detail SET unallocated = greatest(0, unallocated - $3) WHERE company_id = $1 AND doc_id = $2",
          [auth.session.companyId, d.creditDocId, m2(reqAmt)],
        );
        return { applied: true, amount: m2(reqAmt) };
      }

      if (d.action === "reverse_allocation") {
        const orig = (await client.query<{ party_id: string; debit_doc: string; credit_doc: string; settlement_doc: string; amount: string }>(
          `SELECT a.party_id, a.debit_doc, a.credit_doc, a.settlement_doc, a.amount::text
           FROM inv.allocation a
           WHERE a.company_id = $1 AND a.id = $2 AND a.voids IS NULL`,
          [auth.session.companyId, d.allocationId],
        )).rows[0];
        if (!orig) throw new AppError("ALLOCATION_NOT_FOUND", "Allocation not found.", 404);
        // Serialize with payment allocation without requiring write privileges on the immutable journal.
        const target = await client.query(
          "SELECT 1 FROM inv.open_amount WHERE company_id = $1 AND doc_id = $2 AND party_id = $3 FOR UPDATE",
          [auth.session.companyId, orig.debit_doc, orig.party_id],
        );
        if (!target.rows[0]) throw new AppError("OPEN_DOC_NOT_FOUND", "The original open balance is unavailable.", 409);
        const reversed = await client.query(
          "SELECT 1 FROM inv.allocation WHERE company_id = $1 AND voids = $2",
          [auth.session.companyId, d.allocationId],
        );
        if (reversed.rows[0]) throw new AppError("ALREADY_REVERSED", "This allocation was already reversed.", 409);
        await client.query(
          `INSERT INTO inv.allocation (company_id, party_id, debit_doc, credit_doc, settlement_doc, amount, voids)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [auth.session.companyId, orig.party_id, orig.debit_doc, orig.credit_doc, orig.settlement_doc, orig.amount, d.allocationId],
        );
        await client.query(
          "UPDATE inv.payment_detail SET unallocated = unallocated + $3 WHERE company_id = $1 AND doc_id = $2",
          [auth.session.companyId, orig.credit_doc, orig.amount],
        );
        return { reversed: true, amount: orig.amount };
      }

      const amt = D(d.amount);
      if (amt.lte(0)) throw new AppError("INVALID_AMOUNT", "Expense amount must be positive.", 400);
      const docId = newUuid();
      const num = await nextDocNumber(client, auth.session.companyId, "expense", day);
      await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, party_id, external_ref, snapshot, posted_at) VALUES ($1,$2,'expense','posted',$3,$4,$5,$6,$7::jsonb,clock_timestamp())`, [auth.session.companyId, docId, num, day, d.partyId ?? null, d.referenceNo ?? null, JSON.stringify({ category: d.category, amount: m2(amt), notes: d.notes ?? "" })]);
      return { documentId: docId, number: num, amount: m2(amt) };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
