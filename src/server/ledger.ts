import { createHash, randomUUID } from "node:crypto";
import Decimal from "decimal.js";
import type { PgPoolClient } from "@/database";
import { AppError, fiscalStartYear } from "./api";

Decimal.set({ precision: 34, rounding: Decimal.ROUND_HALF_UP });

export function D(v: string | number | Decimal | null | undefined): Decimal {
  if (v === null || v === undefined || v === "") return new Decimal(0);
  const d = new Decimal(v);
  if (!d.isFinite()) throw new AppError("INVALID_DECIMAL", "Decimal value must be finite", 400);
  return d;
}

export function q6(v: string | number | Decimal): string {
  return D(v).toDecimalPlaces(6, Decimal.ROUND_HALF_UP).toFixed(6);
}

export function m2(v: string | number | Decimal): string {
  return D(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function hashPayload(kind: string, payload: unknown): string {
  const canonical = JSON.stringify([kind, canonicalize(payload)]);
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      out[k] = canonicalize((value as Record<string, unknown>)[k]);
    }
    return out;
  }
  return value;
}

export interface StreamContext {
  companyId: string;
  actorId: string;
  deviceId: string | null;
  timezone: string;
  lockThrough: string | null;
  rev: string;
}

/**
 * Ensures the company has at least one virtual system location for a non-warehouse bucket
 * (transit, job, maintenance, scrap) or returns the existing one.
 */
export async function ensureSystemLocation(
  client: PgPoolClient,
  companyId: string,
  bucket: "transit" | "job" | "maintenance" | "scrap",
  code?: string,
  name?: string,
): Promise<string> {
  const locCode = code ?? `SYS-${bucket.toUpperCase()}`;
  const res = await client.query<{ id: string }>(
    "SELECT id FROM inv.location WHERE company_id = $1 AND code = $2",
    [companyId, locCode],
  );
  if (res.rows[0]) return res.rows[0].id;
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.location (company_id, code, name, bucket)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [companyId, locCode, name ?? `System ${bucket}`, bucket],
  );
  return ins.rows[0]!.id;
}

export async function ensureVendorLocation(
  client: PgPoolClient,
  companyId: string,
  partyId: string,
): Promise<string> {
  const locCode = `VEND-${partyId.slice(0, 8).toUpperCase()}`;
  const res = await client.query<{ id: string }>(
    "SELECT id FROM inv.location WHERE company_id = $1 AND bucket = 'vendor' AND party_id = $2 LIMIT 1",
    [companyId, partyId],
  );
  if (res.rows[0]) return res.rows[0].id;
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.location (company_id, code, name, bucket, party_id)
     VALUES ($1, $2, 'Vendor custody', 'vendor', $3) RETURNING id`,
    [companyId, locCode, partyId],
  );
  return ins.rows[0]!.id;
}

export async function ensureEmployeeLocation(
  client: PgPoolClient,
  companyId: string,
  employeeId: string,
): Promise<string> {
  const locCode = `EMP-${employeeId.slice(0, 8).toUpperCase()}`;
  const res = await client.query<{ id: string }>(
    "SELECT id FROM inv.location WHERE company_id = $1 AND bucket = 'employee' AND employee_id = $2 LIMIT 1",
    [companyId, employeeId],
  );
  if (res.rows[0]) return res.rows[0].id;
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.location (company_id, code, name, bucket, employee_id)
     VALUES ($1, $2, 'Employee custody', 'employee', $3) RETURNING id`,
    [companyId, locCode, employeeId],
  );
  return ins.rows[0]!.id;
}

export async function ensureWarehouseHoldLocation(
  client: PgPoolClient,
  companyId: string,
  warehouseId: string,
): Promise<string> {
  const res = await client.query<{ id: string }>(
    "SELECT id FROM inv.location WHERE company_id = $1 AND warehouse_id = $2 AND bucket = 'hold' AND archived_at IS NULL LIMIT 1",
    [companyId, warehouseId],
  );
  if (res.rows[0]) return res.rows[0].id;
  const wh = await client.query<{ code: string }>(
    "SELECT code FROM inv.warehouse WHERE company_id = $1 AND id = $2",
    [companyId, warehouseId],
  );
  const code = `${wh.rows[0]?.code ?? "WH"}-HOLD`;
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.location (company_id, code, name, bucket, warehouse_id)
     VALUES ($1, $2, 'Inspection Hold', 'hold', $3) RETURNING id`,
    [companyId, code, warehouseId],
  );
  return ins.rows[0]!.id;
}

export async function ensureWarehouseSellableLocation(
  client: PgPoolClient,
  companyId: string,
  warehouseId: string,
): Promise<string> {
  const res = await client.query<{ id: string }>(
    "SELECT id FROM inv.location WHERE company_id = $1 AND warehouse_id = $2 AND bucket = 'sellable' AND archived_at IS NULL ORDER BY code ASC LIMIT 1",
    [companyId, warehouseId],
  );
  if (res.rows[0]) return res.rows[0].id;
  const wh = await client.query<{ code: string }>(
    "SELECT code FROM inv.warehouse WHERE company_id = $1 AND id = $2",
    [companyId, warehouseId],
  );
  const code = `${wh.rows[0]?.code ?? "WH"}-SELLABLE`;
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.location (company_id, code, name, bucket, warehouse_id)
     VALUES ($1, $2, 'Sellable Stock', 'sellable', $3) RETURNING id`,
    [companyId, code, warehouseId],
  );
  return ins.rows[0]!.id;
}

export async function ensureDefaultDevice(
  client: PgPoolClient,
  companyId: string,
  actorId: string,
  epoch: string,
): Promise<string> {
  const res = await client.query<{ id: string }>(
    `SELECT id FROM inv.device
     WHERE company_id = $1 AND actor_id = $2 AND epoch = $3 AND revoked_at IS NULL
     ORDER BY enrolled_at ASC LIMIT 1`,
    [companyId, actorId, epoch],
  );
  if (res.rows[0]) return res.rows[0].id;
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.device (company_id, actor_id, epoch, label, consent_at, lease_expires_at)
     VALUES ($1, $2, $3, 'Web Browser', now(), now() + interval '30 days') RETURNING id`,
    [companyId, actorId, epoch],
  );
  return ins.rows[0]!.id;
}

export async function ensureStockKey(
  client: PgPoolClient,
  companyId: string,
  itemId: string,
  tracking: "none" | "lot" | "serial",
  code?: string | null,
  expiresOn?: string | null,
): Promise<{ id: string; blocked: boolean; expiresOn: string | null }> {
  const normCode = tracking === "none" ? "" : (code ?? "").trim();
  if (tracking !== "none" && !normCode) {
    throw new AppError("TRACKING_CODE_REQUIRED", `A ${tracking} code is required for this tracked item.`, 400);
  }
  const existing = await client.query<{ id: string; blocked: boolean; expires_on: string | null }>(
    "SELECT id, blocked, expires_on::text FROM inv.stock_key WHERE company_id = $1 AND item_id = $2 AND code = $3",
    [companyId, itemId, normCode],
  );
  if (existing.rows[0]) {
    return {
      id: existing.rows[0].id,
      blocked: existing.rows[0].blocked,
      expiresOn: existing.rows[0].expires_on,
    };
  }
  const ins = await client.query<{ id: string }>(
    `INSERT INTO inv.stock_key (company_id, item_id, mode, code, expires_on)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [companyId, itemId, tracking, normCode, expiresOn ?? null],
  );
  return { id: ins.rows[0]!.id, blocked: false, expiresOn: expiresOn ?? null };
}

export async function nextDocNumber(
  client: PgPoolClient,
  companyId: string,
  series: string,
  businessDate: string,
): Promise<string> {
  const fy = fiscalStartYear(businessDate);
  const seriesRes = await client.query<{ prefix: string; padding: number }>(
    "SELECT prefix, padding FROM inv.invoice_series WHERE company_id = $1 AND doc_kind = $2 AND is_default = true LIMIT 1",
    [companyId, series],
  );
  const prefix = seriesRes.rows[0]?.prefix ?? series.toUpperCase().replaceAll("_", "-");
  const padding = seriesRes.rows[0]?.padding ?? 4;
  const counter = await client.query<{ last_no: string }>(
    `INSERT INTO inv.doc_counter (company_id, series, fiscal_start, last_no)
     VALUES ($1, $2, $3, 1)
     ON CONFLICT (company_id, series, fiscal_start)
     DO UPDATE SET last_no = inv.doc_counter.last_no + 1
     RETURNING last_no`,
    [companyId, series, fy],
  );
  const n = String(counter.rows[0]!.last_no).padStart(padding, "0");
  return `${prefix}/${fy}-${String(fy + 1).slice(2)}/${n}`;
}

export interface LockResult {
  company: { owner_id: string; timezone: string; lock_through: string | null; access_epoch: string; write_enabled: boolean };
  deviceId: string;
  replayed?: Record<string, unknown>;
}

/**
 * Acquires company -> device -> stream locks in stable order and checks idempotency receipt.
 */
export async function lockStreamAndCheckReplay(
  client: PgPoolClient,
  companyId: string,
  actorId: string,
  commandId: string,
  kind: string,
  payloadHash: string,
  requestedDeviceId?: string | null,
  expectedGeneration?: string,
): Promise<LockResult> {
  const coRes = await client.query<{
    owner_id: string;
    timezone: string;
    lock_through: string | null;
    access_epoch: string;
    write_enabled: boolean;
  }>(
    `SELECT owner_id, timezone, lock_through::text, access_epoch::text, write_enabled
     FROM inv.company WHERE id = $1 AND owner_id = $2 FOR SHARE`,
    [companyId, actorId],
  );
  const company = coRes.rows[0];
  if (!company) throw new AppError("ACCESS_DENIED", "Company ownership verification failed", 403);

  const deviceId = requestedDeviceId
    ? requestedDeviceId
    : await ensureDefaultDevice(client, companyId, actorId, company.access_epoch);

  const devRes = await client.query<{ id: string; revoked_at: Date | null }>(
    `SELECT id, revoked_at FROM inv.device
     WHERE company_id = $1 AND id = $2 AND actor_id = $3 AND epoch = $4 FOR SHARE`,
    [companyId, deviceId, actorId, company.access_epoch],
  );
  if (!devRes.rows[0] || devRes.rows[0].revoked_at) {
    throw new AppError("DEVICE_DENIED", "Enrolled device is invalid or revoked", 403);
  }

  if (expectedGeneration) {
    const lease = await client.query(
      `SELECT 1 FROM inv.offline_lease WHERE company_id = $1 AND device_id = $2
       AND epoch = $3 AND revoked_at IS NULL AND expires_at > now() FOR SHARE`,
      [companyId, deviceId, company.access_epoch],
    );
    if (!lease.rows[0]) throw new AppError("DEVICE_DENIED", "The offline lease is expired or revoked.", 403);
  }
  const stream = await client.query<{ generation: string }>(
    "SELECT generation::text FROM inv.stream WHERE company_id = $1 FOR UPDATE", [companyId],
  );
  if (!stream.rows[0] || (expectedGeneration && stream.rows[0].generation !== expectedGeneration)) {
    throw new AppError("GENERATION_MISMATCH", "Refresh the verified snapshot and reconcile before replay.", 409);
  }

  const prev = await client.query<{ payload_hash: string; result: Record<string, unknown> }>(
    "SELECT payload_hash, result FROM inv.command_receipt WHERE company_id = $1 AND id = $2",
    [companyId, commandId],
  );
  if (prev.rows[0]) {
    if (prev.rows[0].payload_hash !== payloadHash) {
      throw new AppError("ID_REUSED", "Command ID was already used with a different payload.", 409);
    }
    return { company, deviceId, replayed: prev.rows[0].result };
  }

  if (!company.write_enabled) {
    throw new AppError("READ_ONLY", "Workspace is in read-only mode due to subscription status.", 403);
  }
  return { company, deviceId };
}

export async function advanceStreamRevision(
  client: PgPoolClient,
  companyId: string,
  commandId: string,
  deviceId: string,
  actorId: string,
  kind: string,
  payloadHash: string,
  result: Record<string, unknown>,
  changes: Record<string, unknown>[],
  outcome: "applied" | "conflict" | "rejected" = "applied",
): Promise<string> {
  if (outcome !== "applied") {
    await client.query(
      `INSERT INTO inv.command_receipt (company_id, id, device_id, actor_id, payload_hash, kind, outcome, result)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
      [companyId, commandId, deviceId, actorId, payloadHash, kind, outcome, JSON.stringify(result)],
    );
    return "0";
  }

  const revRes = await client.query<{ head: string }>(
    "UPDATE inv.stream SET head = head + 1 WHERE company_id = $1 RETURNING head::text",
    [companyId],
  );
  const rev = revRes.rows[0]!.head;
  const fullResult = { ...result, rev };

  await client.query(
    `INSERT INTO inv.command_receipt (company_id, id, device_id, actor_id, payload_hash, kind, outcome, result)
     VALUES ($1, $2, $3, $4, $5, $6, 'applied', $7::jsonb)`,
    [companyId, commandId, deviceId, actorId, payloadHash, kind, JSON.stringify(fullResult)],
  );
  await client.query(
    "INSERT INTO inv.change_set (company_id, rev, command_id) VALUES ($1, $2, $3)",
    [companyId, rev, commandId],
  );
  await client.query(
    "INSERT INTO inv.sync_payload (company_id, rev, changes) VALUES ($1, $2, $3::jsonb)",
    [companyId, rev, JSON.stringify(changes)],
  );
  return rev;
}

export interface MovementLegInput {
  lineId: string;
  itemId: string;
  keyId: string;
  locationId: string;
  deltaQty: string;
  /** Positive receipt unit cost (used only for inbound ownership-increasing movements). */
  unitCost?: string;
  /** Explicit value delta (for transfers, returns, or WIP/carrying transfers that preserve exact cost). */
  explicitValueDelta?: string;
  /** Whether this leg affects company-owned item_cost (e.g., internal transfers do NOT change owned qty/value!). */
  affectsOwnedCost: boolean;
  /** If true, allow going from hold/sellable without reservation check (e.g. releasing reservation first). */
  skipAvailableCheck?: boolean;
  /** Check count freeze on location. */
  skipFreezeCheck?: boolean;
}

/**
 * Applies a single atomic stock leg to inv.balance, inv.item_cost (if owned), and inv.movement.
 */
export async function applyMovementLeg(
  client: PgPoolClient,
  companyId: string,
  rev: string,
  legNo: number,
  input: MovementLegInput,
): Promise<{ valueDelta: string; onHand: string; unitCost: string }> {
  const dq = D(input.deltaQty);
  if (dq.eq(0)) throw new AppError("ZERO_QTY", "Movement quantity cannot be zero.", 400);

  if (!input.skipFreezeCheck) {
    const locRes = await client.query<{ frozen_by_count_id: string | null; bucket: string }>(
      "SELECT frozen_by_count_id, bucket FROM inv.location WHERE company_id = $1 AND id = $2 FOR SHARE",
      [companyId, input.locationId],
    );
    if (!locRes.rows[0]) throw new AppError("LOCATION_NOT_FOUND", "Stock location not found.", 404);
    if (locRes.rows[0].frozen_by_count_id) {
      throw new AppError("LOCATION_FROZEN", "This location is frozen for an active physical stock count.", 409);
    }
  }

  // Ensure balance row exists before locking
  await client.query(
    `INSERT INTO inv.balance (company_id, key_id, location_id, qty, reserved, version)
     VALUES ($1, $2, $3, 0, 0, 0)
     ON CONFLICT (company_id, key_id, location_id) DO NOTHING`,
    [companyId, input.keyId, input.locationId],
  );
  const balRes = await client.query<{ qty: string; reserved: string }>(
    `SELECT qty::text, reserved::text FROM inv.balance
     WHERE company_id = $1 AND key_id = $2 AND location_id = $3 FOR UPDATE`,
    [companyId, input.keyId, input.locationId],
  );
  const have = D(balRes.rows[0]?.qty ?? "0");
  const held = D(balRes.rows[0]?.reserved ?? "0");
  const nextQty = have.plus(dq);

  if (dq.lt(0)) {
    if (nextQty.lt(0)) {
      throw new AppError("NEGATIVE_STOCK", `Insufficient stock at location. On hand: ${q6(have)}, requested: ${q6(dq.abs())}.`, 409, {
        available: q6(have.minus(held)),
        onHand: q6(have),
      });
    }
    if (!input.skipAvailableCheck && nextQty.lt(held)) {
      throw new AppError(
        "INSUFFICIENT_AVAILABLE",
        `Insufficient unreserved stock. Available: ${q6(have.minus(held))}, requested: ${q6(dq.abs())}.`,
        409,
        { available: q6(have.minus(held)), reserved: q6(held) },
      );
    }
  }

  // Moving weighted average on company-owned stock
  await client.query(
    `INSERT INTO inv.item_cost (company_id, item_id, owned, carrying)
     VALUES ($1, $2, 0, 0)
     ON CONFLICT (company_id, item_id) DO NOTHING`,
    [companyId, input.itemId],
  );
  const costRes = await client.query<{ owned: string; carrying: string }>(
    "SELECT owned::text, carrying::text FROM inv.item_cost WHERE company_id = $1 AND item_id = $2 FOR UPDATE",
    [companyId, input.itemId],
  );
  const oldOwned = D(costRes.rows[0]?.owned ?? "0");
  const oldCarrying = D(costRes.rows[0]?.carrying ?? "0");
  const avgCost = oldOwned.gt(0) ? oldCarrying.div(oldOwned) : new Decimal(0);

  let valueDelta: Decimal;
  if (input.explicitValueDelta !== undefined) {
    valueDelta = D(input.explicitValueDelta).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
  } else if (dq.gt(0)) {
    const rate = input.unitCost !== undefined ? D(input.unitCost) : avgCost;
    if (rate.lt(0)) throw new AppError("INVALID_COST", "Unit cost cannot be negative.", 400);
    valueDelta = dq.mul(rate).toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
  } else {
    const outQty = dq.abs();
    if (input.affectsOwnedCost && oldOwned.gt(0) && outQty.eq(oldOwned)) {
      valueDelta = oldCarrying.neg();
    } else if (input.affectsOwnedCost && oldOwned.gt(0)) {
      valueDelta = oldCarrying.mul(outQty).div(oldOwned).toDecimalPlaces(6, Decimal.ROUND_HALF_UP).neg();
    } else {
      valueDelta = outQty.mul(avgCost).toDecimalPlaces(6, Decimal.ROUND_HALF_UP).neg();
    }
  }

  await client.query(
    `UPDATE inv.balance
     SET qty = $4, version = version + 1
     WHERE company_id = $1 AND key_id = $2 AND location_id = $3`,
    [companyId, input.keyId, input.locationId, q6(nextQty)],
  );

  let nextUnitCost = avgCost;
  if (input.affectsOwnedCost) {
    const nextOwned = oldOwned.plus(dq);
    const nextCarrying = nextOwned.eq(0) ? new Decimal(0) : oldCarrying.plus(valueDelta);
    if (nextOwned.lt(0)) {
      throw new AppError("NEGATIVE_OWNED_STOCK", "Operation would reduce total owned stock below zero.", 409);
    }
    const safeCarrying = nextCarrying.lt(0) ? new Decimal(0) : nextCarrying;
    await client.query(
      `UPDATE inv.item_cost SET owned = $3, carrying = $4 WHERE company_id = $1 AND item_id = $2`,
      [companyId, input.itemId, q6(nextOwned), q6(safeCarrying)],
    );
    nextUnitCost = nextOwned.gt(0) ? safeCarrying.div(nextOwned) : new Decimal(0);
  }

  await client.query(
    `INSERT INTO inv.movement (company_id, rev, leg, line_id, item_id, key_id, location_id, delta, value_delta)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [companyId, rev, legNo, input.lineId, input.itemId, input.keyId, input.locationId, q6(dq), q6(valueDelta)],
  );

  return { valueDelta: q6(valueDelta), onHand: q6(nextQty), unitCost: q6(nextUnitCost) };
}

export async function recordAudit(
  client: PgPoolClient,
  companyId: string,
  actorId: string,
  commandId: string | null,
  action: string,
  subject: string,
  reason?: string | null,
  diff?: Record<string, unknown> | null,
): Promise<void> {
  await client.query(
    `INSERT INTO inv.audit_event (company_id, actor_id, command_id, action, subject, reason, diff)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [companyId, actorId, commandId, action, subject, reason ?? null, diff ? JSON.stringify(diff) : null],
  );
}

export function newUuid(): string {
  return randomUUID();
}
