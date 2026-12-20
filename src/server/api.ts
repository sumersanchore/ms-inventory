import { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { checkSameOrigin } from "./auth";

export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
    public readonly detail?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export async function parseJsonBody<T>(req: NextRequest, schema: z.ZodType<T>): Promise<
  | { ok: true; data: T }
  | { ok: false; response: NextResponse }
> {
  if (!checkSameOrigin(req)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, code: "ORIGIN_DENIED", message: "Cross-origin state-changing request rejected" },
        { status: 403 },
      ),
    };
  }
  let raw: unknown;
  try {
    const ct = req.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      raw = await req.json();
    } else if (ct.includes("form")) {
      raw = Object.fromEntries((await req.formData()).entries());
    } else {
      raw = await req.json();
    }
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, code: "INVALID_JSON", message: "Invalid JSON request body" }, { status: 400 }),
    };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          code: "VALIDATION_ERROR",
          message: "Please review the highlighted fields.",
          errors: parsed.error.flatten(),
        },
        { status: 400 },
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(
      { ok: false, code: err.code, message: err.message, ...(err.detail ? { detail: err.detail } : {}) },
      { status: err.status },
    );
  }
  const pgErr = err as { code?: string; message?: string; constraint?: string };
  if (pgErr?.code === "23505") {
    return NextResponse.json(
      { ok: false, code: "DUPLICATE_RECORD", message: "A record with this unique identifier already exists." },
      { status: 409 },
    );
  }
  if (pgErr?.code === "23503") {
    return NextResponse.json(
      { ok: false, code: "REFERENCE_ERROR", message: "Referenced record does not exist in this company scope." },
      { status: 400 },
    );
  }
  if (pgErr?.code === "23514") {
    return NextResponse.json(
      { ok: false, code: "CONSTRAINT_VIOLATION", message: "Operation violates an inventory or financial integrity rule." },
      { status: 409 },
    );
  }
  if (pgErr?.code === "42501") {
    return NextResponse.json(
      { ok: false, code: "ACCESS_DENIED", message: "Not authorized for this company record." },
      { status: 403 },
    );
  }
  console.error(JSON.stringify({ event: "api.error", code: pgErr?.code ?? "UNKNOWN" }));
  return NextResponse.json(
    { ok: false, code: "INTERNAL_ERROR", message: "An unexpected server error occurred." },
    { status: 500 },
  );
}

export function todayInTimezone(tz = "Asia/Kolkata"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function fiscalStartYear(isoDate: string): number {
  const [yStr, mStr] = isoDate.split("-");
  const y = Number(yStr ?? 2026);
  const m = Number(mStr ?? 4);
  return m >= 4 ? y : y - 1;
}

export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    if (/[",\n\r]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
    return s;
  };
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\r\n");
}
