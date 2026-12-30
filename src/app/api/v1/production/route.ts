import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody, todayInTimezone } from "@/server/api";
import {
  advanceStreamRevision,
  applyMovementLeg,
  D,
  ensureStockKey,
  ensureSystemLocation,
  ensureWarehouseSellableLocation,
  hashPayload,
  lockStreamAndCheckReplay,
  m2,
  newUuid,
  nextDocNumber,
  q6,
} from "@/server/ledger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "production", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const recipes = await client.query(
        `SELECT r.id, r.output_item, i.sku, i.name AS output_name, r.revision, r.yield_qty::text,
                r.activated_at, r.retired_at,
                (SELECT json_agg(json_build_object('item_id', ing.item_id, 'sku', ii.sku, 'name', ii.name, 'qty', ing.qty::text))
                 FROM inv.ingredient ing JOIN inv.item ii ON (ii.company_id, ii.id) = (ing.company_id, ing.item_id)
                 WHERE ing.company_id = r.company_id AND ing.recipe_id = r.id) AS ingredients
         FROM inv.recipe r JOIN inv.item i ON (i.company_id, i.id) = (r.company_id, r.output_item)
         WHERE r.company_id = $1 ORDER BY i.name, r.revision DESC`,
        [auth.session.companyId],
      );
      const runs = await client.query(
        `SELECT pr.id, pr.order_doc, pr.recipe_id, pr.run_no, pr.state,
                pr.planned_qty::text, pr.produced_qty::text, pr.scrap_qty::text,
                pr.labour_cost::text, pr.overhead_cost::text, pr.scrap_recovery::text, pr.closed_at,
                d.number AS order_number, i.name AS output_name,
                coalesce((SELECT sum(w.delta) FROM inv.wip_entry w WHERE w.company_id = pr.company_id AND w.run_id = pr.id), 0)::text AS wip_balance
         FROM inv.production_run pr
         JOIN inv.document d ON (d.company_id, d.id) = (pr.company_id, pr.order_doc)
         JOIN inv.recipe r ON (r.company_id, r.id) = (pr.company_id, pr.recipe_id)
         JOIN inv.item i ON (i.company_id, i.id) = (r.company_id, r.output_item)
         WHERE pr.company_id = $1 ORDER BY pr.run_no DESC, d.posted_at DESC LIMIT 100`,
        [auth.session.companyId],
      );
      const wip = await client.query(
        `SELECT rm.*, i.sku, i.name AS item_name
         FROM inv.run_material rm JOIN inv.item i ON (i.company_id, i.id) = (rm.company_id, rm.item_id)
         WHERE rm.company_id = $1 ORDER BY i.name ASC LIMIT 200`,
        [auth.session.companyId],
      );
      return { recipes: recipes.rows, runs: runs.rows, materials: wip.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("recipe_activate"),
    outputItemId: z.string().uuid(),
    yieldQty: z.string().default("1"),
    ingredients: z.array(z.strictObject({ itemId: z.string().uuid(), qty: z.string() })).min(1),
  }),
  z.strictObject({
    action: z.literal("order_release"),
    recipeId: z.string().uuid(),
    plannedQty: z.string(),
  }),
  z.strictObject({
    action: z.literal("issue_material"),
    runId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
  }),
  z.strictObject({
    action: z.literal("return_material"),
    runId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
  }),
  z.strictObject({
    action: z.literal("consume"),
    runId: z.string().uuid(),
    itemId: z.string().uuid(),
    qty: z.string(),
  }),
  z.strictObject({
    action: z.literal("output_cost"),
    runId: z.string().uuid(),
    warehouseId: z.string().uuid(),
    producedQty: z.string(),
    labourCost: z.string().default("0"),
    overheadCost: z.string().default("0"),
    scrapRecovery: z.string().default("0"),
  }),
  z.strictObject({
    action: z.literal("close"),
    runId: z.string().uuid(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "production", "create", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const cmdId = newUuid();
      const hash = hashPayload(`prod.${d.action}`, d);
      const lock = await lockStreamAndCheckReplay(client, auth.session.companyId, auth.session.principalId, cmdId, `prod.${d.action}`, hash);
      const day = todayInTimezone(lock.company.timezone);

      if (d.action === "recipe_activate") {
        // Recursive cycle guard: disallow direct and transitive self-references
        const ingredientIds = Array.from(new Set(d.ingredients.map((i) => i.itemId)));
        if (ingredientIds.includes(d.outputItemId)) {
          throw new AppError("BOM_CYCLE", "An output item cannot list itself as an ingredient.", 400);
        }
        const cycleRes = await client.query<{ id: string }>(
          `WITH RECURSIVE deps AS (
             SELECT unnest($2::uuid[]) AS item_id
             UNION
             SELECT ing.item_id
             FROM deps
             JOIN inv.recipe r ON r.company_id = $1 AND r.output_item = deps.item_id AND r.retired_at IS NULL
             JOIN inv.ingredient ing ON ing.company_id = r.company_id AND ing.recipe_id = r.id
           )
           SELECT item_id AS id FROM deps WHERE item_id = $3 LIMIT 1`,
          [auth.session.companyId, ingredientIds, d.outputItemId],
        );
        if (cycleRes.rows.length > 0) {
          throw new AppError("BOM_CYCLE", "Bill of Materials creates a circular dependency with an existing active recipe.", 409);
        }
        await client.query(
          "UPDATE inv.recipe SET retired_at = now() WHERE company_id = $1 AND output_item = $2 AND activated_at IS NOT NULL AND retired_at IS NULL",
          [auth.session.companyId, d.outputItemId],
        );
        const revNo = Number((await client.query<{ m: number }>("SELECT coalesce(max(revision), 0)::int + 1 AS m FROM inv.recipe WHERE company_id = $1 AND output_item = $2", [auth.session.companyId, d.outputItemId])).rows[0]?.m ?? 1);
        const rIns = await client.query<{ id: string }>(
          "INSERT INTO inv.recipe (company_id, output_item, revision, yield_qty, activated_at) VALUES ($1,$2,$3,$4,now()) RETURNING id",
          [auth.session.companyId, d.outputItemId, revNo, q6(d.yieldQty)],
        );
        const recipeId = rIns.rows[0]!.id;
        for (const ing of d.ingredients) {
          await client.query("INSERT INTO inv.ingredient (company_id, recipe_id, item_id, qty) VALUES ($1,$2,$3,$4)", [auth.session.companyId, recipeId, ing.itemId, q6(ing.qty)]);
        }
        return { recipeId, revision: revNo };
      }

      if (d.action === "order_release") {
        const docId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "work_order", day);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, posted_at) VALUES ($1,$2,'work_order','confirmed',$3,$4,clock_timestamp())`, [auth.session.companyId, docId, num, day]);
        const rIns = await client.query<{ id: string }>(
          `INSERT INTO inv.production_run (company_id, order_doc, recipe_id, run_no, planned_qty, state)
           VALUES ($1,$2,$3,1,$4,'released') RETURNING id`,
          [auth.session.companyId, docId, d.recipeId, q6(d.plannedQty)],
        );
        return { runId: rIns.rows[0]!.id, orderDocId: docId, number: num };
      }

      if (d.action === "issue_material" || d.action === "return_material") {
        const qty = D(d.qty);
        if (qty.lte(0)) throw new AppError("INVALID_QTY", "Material quantity must be positive.", 400);
        const jobLoc = await ensureSystemLocation(client, auth.session.companyId, "job");
        const whLoc = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const item = (await client.query<{ base_unit_id: string }>("SELECT base_unit_id FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, "none", "");
        if (d.action === "return_material") {
          const rm = (await client.query<{ issued_qty: string; consumed_qty: string; returned_qty: string }>(
            "SELECT issued_qty::text, consumed_qty::text, returned_qty::text FROM inv.run_material WHERE company_id = $1 AND run_id = $2 AND key_id = $3 FOR UPDATE",
            [auth.session.companyId, d.runId, key.id],
          )).rows[0];
          const maxReturn = rm ? D(rm.issued_qty).minus(D(rm.consumed_qty)).minus(D(rm.returned_qty)) : D(0);
          if (qty.gt(maxReturn)) {
            throw new AppError("RETURN_EXCEEDS_ISSUED", `Cannot return ${q6(qty)}; only ${q6(maxReturn)} unconsumed material remains issued to this run.`, 409);
          }
        }
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, d.action === "issue_material" ? "wo_issue" : "wo_return", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, d.action, hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, posted_at) VALUES ($1,$2,$3,'posted',$4,$5,$6,clock_timestamp())`, [auth.session.companyId, docId, d.action, num, day, cmdId]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty)]);

        if (d.action === "issue_material") {
          const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: whLoc, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
          await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: d.itemId, keyId: key.id, locationId: jobLoc, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
          const val = D(outMv.valueDelta).abs();
          await client.query(
            `INSERT INTO inv.run_material (company_id, run_id, item_id, key_id, issued_qty, issued_value)
             VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (company_id, run_id, key_id) DO UPDATE SET
               issued_qty = inv.run_material.issued_qty + EXCLUDED.issued_qty,
               issued_value = inv.run_material.issued_value + EXCLUDED.issued_value`,
            [auth.session.companyId, d.runId, d.itemId, key.id, q6(qty), q6(val)],
          );
          await client.query("UPDATE inv.production_run SET state = 'in_progress' WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.runId]);
        } else {
          const outMv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: jobLoc, deltaQty: q6(qty.neg()), affectsOwnedCost: false });
          await applyMovementLeg(client, auth.session.companyId, rev, 2, { lineId, itemId: d.itemId, keyId: key.id, locationId: whLoc, deltaQty: q6(qty), explicitValueDelta: q6(D(outMv.valueDelta).neg()), affectsOwnedCost: false });
          await client.query(
            `UPDATE inv.run_material SET returned_qty = returned_qty + $3, issued_value = greatest(0, issued_value - $4)
             WHERE company_id = $1 AND run_id = $2 AND key_id = $5`,
            [auth.session.companyId, d.runId, q6(qty), q6(D(outMv.valueDelta).abs()), key.id],
          );
        }
        return { documentId: docId, number: num, rev };
      }

      if (d.action === "consume") {
        const qty = D(d.qty);
        const jobLoc = await ensureSystemLocation(client, auth.session.companyId, "job");
        const item = (await client.query<{ base_unit_id: string }>("SELECT base_unit_id FROM inv.item WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.itemId])).rows[0];
        if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found.", 404);
        const key = await ensureStockKey(client, auth.session.companyId, d.itemId, "none", "");
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "wo_consume", day);
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "consume", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, posted_at) VALUES ($1,$2,'wo_consume','posted',$3,$4,$5,clock_timestamp())`, [auth.session.companyId, docId, num, day, cmdId]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1)`, [auth.session.companyId, lineId, docId, d.itemId, item.base_unit_id, q6(qty)]);
        const mv = await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: d.itemId, keyId: key.id, locationId: jobLoc, deltaQty: q6(qty.neg()), affectsOwnedCost: true });
        const costAdded = D(mv.valueDelta).abs();
        await client.query(`INSERT INTO inv.wip_entry (company_id, run_id, doc_id, kind, delta) VALUES ($1,$2,$3,'material',$4)`, [auth.session.companyId, d.runId, docId, q6(costAdded)]);
        await client.query(
          `UPDATE inv.run_material SET consumed_qty = consumed_qty + $3, consumed_value = consumed_value + $4 WHERE company_id = $1 AND run_id = $2 AND key_id = $5`,
          [auth.session.companyId, d.runId, q6(qty), q6(costAdded), key.id],
        );
        return { documentId: docId, number: num, wipAdded: q6(costAdded) };
      }

      if (d.action === "output_cost") {
        const produced = D(d.producedQty);
        if (produced.lte(0)) throw new AppError("INVALID_QTY", "Produced quantity must be positive.", 400);
        const run = (await client.query<{ id: string; output_item: string; base_unit_id: string }>(
          `SELECT pr.id, r.output_item, i.base_unit_id
           FROM inv.production_run pr
           JOIN inv.recipe r ON (r.company_id, r.id) = (pr.company_id, pr.recipe_id)
           JOIN inv.item i ON (i.company_id, i.id) = (r.company_id, r.output_item)
           WHERE pr.company_id = $1 AND pr.id = $2`,
          [auth.session.companyId, d.runId],
        )).rows[0];
        if (!run) throw new AppError("RUN_NOT_FOUND", "Production run not found.", 404);

        const wipMat = D((await client.query<{ s: string }>("SELECT coalesce(sum(delta), 0)::text AS s FROM inv.wip_entry WHERE company_id = $1 AND run_id = $2", [auth.session.companyId, d.runId])).rows[0]?.s ?? "0");
        const extra = D(d.labourCost).plus(D(d.overheadCost)).minus(D(d.scrapRecovery));
        const totalRunCost = wipMat.plus(extra);
        if (totalRunCost.lt(0)) throw new AppError("INVALID_COST", "Total run cost cannot be negative.", 400);
        const unitCost = totalRunCost.div(produced);

        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(client, auth.session.companyId, "wo_output", day);
        const sellLoc = await ensureWarehouseSellableLocation(client, auth.session.companyId, d.warehouseId);
        const key = await ensureStockKey(client, auth.session.companyId, run.output_item, "none", "");
        const rev = await advanceStreamRevision(client, auth.session.companyId, cmdId, lock.deviceId, auth.session.principalId, "output_cost", hash, { status: "applied", documentId: docId, number: num }, [{ type: "document", id: docId }]);
        await client.query(`INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, posted_at) VALUES ($1,$2,'wo_output','posted',$3,$4,$5,clock_timestamp())`, [auth.session.companyId, docId, num, day, cmdId]);
        await client.query(`INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate) VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7)`, [auth.session.companyId, lineId, docId, run.output_item, run.base_unit_id, q6(produced), q6(unitCost)]);
        await applyMovementLeg(client, auth.session.companyId, rev, 1, { lineId, itemId: run.output_item, keyId: key.id, locationId: sellLoc, deltaQty: q6(produced), unitCost: q6(unitCost), affectsOwnedCost: true });

        if (!extra.eq(0)) {
          await client.query(`INSERT INTO inv.wip_entry (company_id, run_id, doc_id, kind, delta) VALUES ($1,$2,$3,'labour_overhead_scrap',$4)`, [auth.session.companyId, d.runId, docId, q6(extra)]);
        }
        await client.query(`INSERT INTO inv.wip_entry (company_id, run_id, doc_id, kind, delta) VALUES ($1,$2,$3,'output_transfer',$4)`, [auth.session.companyId, d.runId, docId, q6(totalRunCost.neg())]);
        await client.query(
          `UPDATE inv.production_run SET produced_qty = produced_qty + $3, labour_cost = labour_cost + $4, overhead_cost = overhead_cost + $5, scrap_recovery = scrap_recovery + $6
           WHERE company_id = $1 AND id = $2`,
          [auth.session.companyId, d.runId, q6(produced), m2(d.labourCost), m2(d.overheadCost), m2(d.scrapRecovery)],
        );
        return { documentId: docId, number: num, unitCost: q6(unitCost), totalRunCost: q6(totalRunCost) };
      }

      // Close run (W06) — strictly requires zero WIP balance!
      const wipLeft = D((await client.query<{ s: string }>("SELECT coalesce(sum(delta), 0)::text AS s FROM inv.wip_entry WHERE company_id = $1 AND run_id = $2", [auth.session.companyId, d.runId])).rows[0]?.s ?? "0");
      if (wipLeft.abs().gt("0.01")) {
        throw new AppError("WIP_NOT_ZERO", `Cannot close work order with residual WIP value ${m2(wipLeft)}. Post output cost first.`, 409);
      }
      await client.query("UPDATE inv.production_run SET state = 'closed', closed_at = now() WHERE company_id = $1 AND id = $2", [auth.session.companyId, d.runId]);
      return { closed: true };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
