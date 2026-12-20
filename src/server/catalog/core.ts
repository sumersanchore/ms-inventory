import { z } from "zod";
import type { PgPoolClient } from "@/database";
import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx } from "../auth";
import { AppError, handleApiError, parseJsonBody } from "../api";
import {
  advanceStreamRevision,
  hashPayload,
  lockStreamAndCheckReplay,
  recordAudit,
} from "../ledger";

export const id = z.uuid(),
  name = z.string().trim().min(1).max(160),
  amount = z
    .string()
    .regex(/^\d{1,15}(?:\.\d{1,6})?$/, "Use a nonnegative decimal with up to six places");
export const optionalId = id.nullish();
export function check(
  condition: unknown,
  message: string,
  code = "CATALOG_CONFLICT",
  detail?: Record<string, unknown>,
): asserts condition {
  if (!condition) throw new AppError(code, message, 409, detail);
}
export interface Context {
  db: PgPoolClient;
  co: string;
  actor: string;
  key: string;
  version: string | null;
  day: string;
}
export async function one(ctx: Context, sql: string, ...params: unknown[]) {
  const row = (await ctx.db.query(sql, [ctx.co, ...params])).rows[0];
  check(row, "Record unavailable in this company. Refresh and try again.", "NOT_FOUND");
  return row;
}
export function version(ctx: Context, actual: unknown) {
  check(
    ctx.version === String(actual),
    "This record changed. Reload before saving.",
    "STALE_VERSION",
  );
}
export type Result = Record<string, unknown>;
export function endpoint<T>(
  kind: string,
  schema: z.ZodType<T>,
  work: (ctx: Context, d: T) => Promise<Result>,
) {
  return async (req: NextRequest) => {
    const auth = await requireOwnerCompany(req, { requireWrite: true });
    if (!auth.ok) return auth.response;
    const body = await parseJsonBody(req, schema);
    if (!body.ok) return body.response;
    const key = req.headers.get("Idempotency-Key");
    if (!key || !id.safeParse(key).success)
      return NextResponse.json(
        { ok: false, message: "A UUID Idempotency-Key is required." },
        { status: 400 },
      );
    const expected = req.headers.get("If-Match")?.replaceAll('"', "") ?? null;
    const co = auth.session.companyId,
      actor = auth.session.principalId;
    try {
      const result = await runInTenantTx(auth.pool, co, async (db) => {
        const hash = hashPayload(kind, [req.nextUrl.pathname, expected, body.data]);
        const lock = await lockStreamAndCheckReplay(db, co, actor, key, kind, hash);
        if (lock.replayed) return { ...lock.replayed, replayed: true };
        const { todayInTimezone } = await import("../api");
        const ctx = {
          db,
          co,
          actor,
          key,
          version: expected,
          day: todayInTimezone(lock.company.timezone),
        };
        const out = await work(ctx, body.data);
        const { changes, afterReceipt, ...summary } = out;
        const rev = await advanceStreamRevision(
          db,
          co,
          key,
          lock.deviceId,
          actor,
          kind,
          hash,
          { status: "applied", ...summary },
          Array.isArray(changes) ? changes : [{ type: kind, id: summary.id ?? key }],
        );
        if (typeof afterReceipt === "function") await afterReceipt(rev);
        await recordAudit(db, co, actor, key, kind, String(summary.id ?? key));
        return { ...summary, rev };
      });
      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    } catch (e) {
      return handleApiError(e);
    }
  };
}
export function withPath(field: string, handler: (req: NextRequest) => Promise<Response>) {
  return async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
    const { id: value } = await params;
    const data = await req.json().catch(() => null);
    if (!id.safeParse(value).success || !data || (data[field] && value !== data[field]))
      return NextResponse.json({ ok: false, message: "Invalid reference" }, { status: 400 });
    return handler(
      new NextRequest(req.url, {
        method: req.method,
        headers: req.headers,
        body: JSON.stringify({ ...data, [field]: value }),
      }),
    );
  };
}
