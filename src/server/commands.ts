import { item, party, saveItem, saveParty } from "./catalog/masters";
import { quickStockDataSchema } from "@/validations/quick";
import type { PgPoolClient } from "@/database";
import { AppError, todayInTimezone } from "./api";
import {
  advanceStreamRevision,
  applyMovementLeg,
  D,
  ensureStockKey,
  ensureWarehouseSellableLocation,
  hashPayload,
  lockStreamAndCheckReplay,
  newUuid,
  nextDocNumber,
  q6,
  recordAudit,
} from "./ledger";

export interface CommandInput {
  id: string;
  type: string;
  dependsOn?: string[];
  data: Record<string, unknown>;
}

export interface CommandOutcomeResult {
  id: string;
  status: "applied" | "conflict" | "rejected";
  code?: string;
  message?: string;
  documentId?: string;
  number?: string;
  rev?: string;
  replayed?: boolean;
  extra?: Record<string, unknown>;
}

/**
 * Shared command executor reused identically by online API routes and offline sync/push replay.
 */
export async function executeCommandInTx(
  client: PgPoolClient,
  companyId: string,
  actorId: string,
  deviceId: string | null | undefined,
  cmd: CommandInput,
  generation?: string,
): Promise<CommandOutcomeResult> {
  const payloadHash = hashPayload(
    cmd.type,
    cmd.dependsOn?.length ? { data: cmd.data, dependsOn: cmd.dependsOn } : cmd.data,
  );
  const lock = await lockStreamAndCheckReplay(
    client,
    companyId,
    actorId,
    cmd.id,
    cmd.type,
    payloadHash,
    deviceId,
    generation,
  );
  if (lock.replayed) {
    const r = lock.replayed;
    return {
      id: cmd.id,
      status: (r.status as "applied" | "conflict" | "rejected") ?? "applied",
      ...(r.code ? { code: String(r.code) } : {}),
      ...(r.documentId ? { documentId: String(r.documentId) } : {}),
      ...(r.number ? { number: String(r.number) } : {}),
      ...(r.rev ? { rev: String(r.rev) } : {}),
      ...(r.message ? { message: String(r.message) } : {}),
      replayed: true,
      extra: r,
    };
  }

  if (cmd.dependsOn?.length) {
    const dependencies = await client.query<{ id: string }>(
      "SELECT id FROM inv.command_receipt WHERE company_id = $1 AND id = ANY($2::uuid[]) AND outcome = 'applied'",
      [companyId, cmd.dependsOn],
    );
    if (dependencies.rows.length !== new Set(cmd.dependsOn).size) {
      throw new AppError(
        "DEPENDENCY_BLOCKED",
        "A prerequisite command has no applied receipt.",
        409,
      );
    }
  }

  const day = String(cmd.data.businessDate ?? todayInTimezone(lock.company.timezone));

  try {
    if (cmd.type === "item.create.v1" || cmd.type === "party.create.v1") {
      const c = { db: client, co: companyId, actor: actorId, day, key: cmd.id, version: null };
      await client.query("savepoint master");
      try {
        const isItem = cmd.type === "item.create.v1";
        const parsed = (isItem ? item : party).safeParse(cmd.data);
        if (!parsed.success || !parsed.data.id)
          throw new AppError(
            "INVALID_INPUT",
            "Provide a valid provisional ID and master fields.",
            400,
          );
        if (!isItem && (cmd.data.creditDays != null || cmd.data.creditLimit != null))
          throw new AppError("ONLINE_REVIEW", "Credit terms require online review", 409);
        const result = isItem
          ? await saveItem(c, item.parse(cmd.data))
          : await saveParty(c, party.parse(cmd.data));
        const payload = {
          status: "applied" as const,
          documentId: result.id,
          number: result.number,
        };
        const rev = await advanceStreamRevision(
          client,
          companyId,
          cmd.id,
          lock.deviceId,
          actorId,
          cmd.type,
          payloadHash,
          payload,
          [{ type: isItem ? "item" : "party", id: result.id }],
        );
        await recordAudit(client, companyId, actorId, cmd.id, cmd.type, result.id);
        await client.query("release savepoint master");
        return { id: cmd.id, ...payload, rev };
      } catch (e) {
        await client.query("rollback to savepoint master");
        throw e;
      }
    }
    if (
      cmd.type === "quick.v1" ||
      cmd.type === "receipt.other.v1" ||
      cmd.type === "stock.issue.v1"
    ) {
      const parsed = quickStockDataSchema.safeParse(cmd.data);
      if (!parsed.success)
        throw new AppError("INVALID_INPUT", "Review the quick entry fields.", 400);
      const data = parsed.data;
      const action =
        cmd.type === "receipt.other.v1"
          ? "other_in"
          : cmd.type === "stock.issue.v1"
            ? "consume"
            : (data.action ?? "other_in");
      if (data.action && data.action !== action)
        throw new AppError("INVALID_INPUT", "Movement type does not match the command.", 400);
      const itemId = data.itemId;
      const rawQty = data.qty ?? data.quantity;
      if (!rawQty) throw new AppError("INVALID_INPUT", "Enter a positive quantity.", 400);
      const qty = D(rawQty);
      const reason =
        data.reason ?? (action === "other_in" ? "Other stock receipt" : "Internal issue");
      const today = todayInTimezone(lock.company.timezone);
      if (day > today)
        throw new AppError("FUTURE_DATE", "Use a business date on or before today.", 400);
      if (lock.company.lock_through && day <= lock.company.lock_through) {
        throw new AppError("PERIOD_LOCKED", "The selected business date is closed.", 409);
      }

      let locationId = data.locationId;
      if (!locationId && data.warehouseId) {
        locationId = await ensureWarehouseSellableLocation(client, companyId, data.warehouseId);
      }
      const location = await client.query<{ id: string }>(
        `SELECT id FROM inv.location
         WHERE company_id = $1 AND bucket = 'sellable' AND archived_at IS NULL
           AND ($2::uuid IS NULL OR id = $2)
         ORDER BY code, id LIMIT 1 FOR SHARE`,
        [companyId, locationId ?? null],
      );
      locationId = location.rows[0]?.id;
      if (!locationId)
        throw new AppError("LOCATION_MISSING", "Choose an active sellable location.", 400);

      const itemRes = await client.query<{
        base_unit_id: string;
        places: number;
        tracking: string;
        kind: string;
      }>(
        `SELECT i.base_unit_id, u.places, i.tracking, i.kind FROM inv.item i
         JOIN inv.unit u ON (i.company_id, i.base_unit_id) = (u.company_id, u.id)
         WHERE i.company_id = $1 AND i.id = $2 AND i.archived_at IS NULL FOR SHARE OF i, u`,
        [companyId, itemId],
      );
      const item = itemRes.rows[0];
      if (!item) throw new AppError("ITEM_NOT_FOUND", "Item not found in this company.", 404);
      if (item.kind === "service" || item.tracking !== "none") {
        throw new AppError(
          "USE_FULL_WORKFLOW",
          "Use the full movement workflow for tracked items. Services have no stock.",
          400,
        );
      }
      if (qty.decimalPlaces() > item.places)
        throw new AppError("EXCESS_PRECISION", "Quantity exceeds the base unit precision.", 400);

      await client.query("SAVEPOINT cmd_stock");
      try {
        const key = await ensureStockKey(client, companyId, itemId, "none");
        if (action === "consume" && key.blocked)
          throw new AppError("STOCK_KEY_BLOCKED", "This stock is on hold.", 409);
        const unitCost = action === "other_in" ? (data.unitCost ?? data.price) : undefined;
        if (action === "other_in" && unitCost === undefined) {
          throw new AppError("COST_REQUIRED", "Enter a receipt unit cost.", 400);
        }
        const docId = newUuid();
        const lineId = newUuid();
        const num = await nextDocNumber(
          client,
          companyId,
          action === "other_in" ? "other_in" : "issue",
          day,
        );
        const rev = await advanceStreamRevision(
          client,
          companyId,
          cmd.id,
          lock.deviceId,
          actorId,
          cmd.type,
          payloadHash,
          { status: "applied", documentId: docId, number: num },
          [
            { type: "document", id: docId },
            { type: "stock", itemId, locationId, keyId: key.id },
          ],
        );

        await client.query(
          `INSERT INTO inv.document (company_id, id, kind, state, number, business_date, source_cmd, snapshot, posted_at)
           VALUES ($1,$2,$3,'posted',$4,$5,$6,$7::jsonb,clock_timestamp())`,
          [
            companyId,
            docId,
            action,
            num,
            day,
            cmd.id,
            JSON.stringify({ reason, purpose: data.purpose ?? action }),
          ],
        );
        await client.query(
          `INSERT INTO inv.doc_line (company_id, id, doc_id, pos, item_id, unit_id, entered, base_qty, factor, rate)
           VALUES ($1,$2,$3,1,$4,$5,$6,$6,1,$7)`,
          [companyId, lineId, docId, itemId, item.base_unit_id, q6(qty), unitCost ?? null],
        );

        const move = await applyMovementLeg(client, companyId, rev, 1, {
          lineId,
          itemId,
          keyId: key.id,
          locationId,
          deltaQty: action === "other_in" ? q6(qty) : q6(qty.neg()),
          ...(unitCost !== undefined ? { unitCost } : {}),
          affectsOwnedCost: true,
        });

        await recordAudit(client, companyId, actorId, cmd.id, action, docId, reason, {
          num,
          qty: q6(qty),
          onHand: move.onHand,
        });
        await client.query("RELEASE SAVEPOINT cmd_stock");
        return {
          id: cmd.id,
          status: "applied",
          documentId: docId,
          number: num,
          rev,
          extra: { onHand: move.onHand },
        };
      } catch (inner) {
        await client.query("ROLLBACK TO SAVEPOINT cmd_stock");
        await client.query("RELEASE SAVEPOINT cmd_stock");
        throw inner;
      }
    }

    throw new AppError(
      "UNSUPPORTED_COMMAND",
      `Command type "${cmd.type}" is not handled by sync push.`,
      400,
    );
  } catch (err) {
    if (err instanceof AppError && err.status === 409) {
      const resPayload = {
        status: "conflict",
        code: err.code,
        message: err.message,
        ...(err.detail ?? {}),
      };
      await advanceStreamRevision(
        client,
        companyId,
        cmd.id,
        lock.deviceId,
        actorId,
        cmd.type,
        payloadHash,
        resPayload,
        [],
        "conflict",
      );
      return {
        id: cmd.id,
        status: "conflict",
        code: err.code,
        message: err.message,
        extra: resPayload,
      };
    }
    throw err;
  }
}
