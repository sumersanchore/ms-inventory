import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, runInTenantTx } from "@/server/auth";
import { requireModulePermission } from "@/server/rbac";
import { AppError, handleApiError, parseJsonBody } from "@/server/api";
import { ROLE_PRESETS, type TeamRole } from "@/lib/domain/rbac";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const roleSchema = z.enum([
  "owner",
  "storekeeper",
  "purchase_manager",
  "sales_manager",
  "production_qc",
  "accountant",
]);

const permissionsSchema = z.record(
  z.string(),
  z.array(z.enum(["view", "create", "edit", "approve", "export"])),
);

export async function GET(req: NextRequest) {
  const auth = await requireModulePermission(req, "team", "view");
  if (!auth.ok) return auth.response;
  try {
    const data = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const members = await client
        .query(
          `SELECT m.id, m.employee_id, m.display_name, m.email, m.role, m.permissions,
                  m.can_view_cost, m.active, m.created_at, m.updated_at,
                  (m.password_hash IS NOT NULL) AS has_password,
                  m.last_login_at
           FROM inv.company_member m
           WHERE m.company_id = $1
           ORDER BY m.active DESC, m.display_name ASC`,
          [auth.session.companyId],
        )
        .catch(async (err: { code?: string }) => {
          if (err?.code !== "42703") throw err;
          return client.query(
            `SELECT m.id, m.employee_id, m.display_name, m.email, m.role, m.permissions,
                    m.can_view_cost, m.active, m.created_at, m.updated_at,
                    false AS has_password,
                    NULL::timestamptz AS last_login_at
             FROM inv.company_member m
             WHERE m.company_id = $1
             ORDER BY m.active DESC, m.display_name ASC`,
            [auth.session.companyId],
          );
        });
      const activity = await client
        .query(
          `SELECT a.id, a.action, a.subject, a.reason, a.at_time,
                  coalesce(a.diff->>'actorName', 'Owner') AS actor_name
           FROM inv.audit_event a
           WHERE a.company_id = $1
           ORDER BY a.at_time DESC
           LIMIT 40`,
          [auth.session.companyId],
        )
        .catch(() => ({ rows: [] }));
      return { members: members.rows, activity: activity.rows };
    });
    return NextResponse.json({ ok: true, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

const postSchema = z.strictObject({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters").max(128).optional().or(z.literal("")),
  role: roleSchema,
  canViewCost: z.boolean().optional(),
  permissions: permissionsSchema.optional(),
  employeeId: z.string().uuid().optional().nullable(),
});

export async function POST(req: NextRequest) {
  const auth = await requireModulePermission(req, "team", "edit", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, postSchema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  const preset = ROLE_PRESETS[d.role as TeamRole];
  const permissions = d.permissions ?? preset.permissions;
  const canViewCost = d.canViewCost ?? preset.canViewCost;
  const passwordHash = d.password ? hashPassword(d.password) : null;

  try {
    const out = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const ins = await client.query<{ id: string }>(
        `INSERT INTO inv.company_member (company_id, employee_id, display_name, email, role, permissions, can_view_cost, active, password_hash)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, true, $8)
         RETURNING id`,
        [
          auth.session.companyId,
          d.employeeId || null,
          d.displayName,
          d.email || null,
          d.role,
          JSON.stringify(permissions),
          canViewCost,
          passwordHash,
        ],
      );
      return { id: ins.rows[0]!.id };
    });
    return NextResponse.json({ ok: true, ...out }, { status: 201 });
  } catch (err) {
    if ((err as { code?: string })?.code === "23505") {
      return NextResponse.json(
        { ok: false, code: "EMAIL_EXISTS", message: "An active team member already uses this email." },
        { status: 409 },
      );
    }
    return handleApiError(err);
  }
}

const patchSchema = z.strictObject({
  id: z.string().uuid(),
  displayName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().max(160).optional().or(z.literal("")),
  password: z.string().min(6, "Password must be at least 6 characters").max(128).optional().or(z.literal("")),
  role: roleSchema.optional(),
  canViewCost: z.boolean().optional(),
  permissions: permissionsSchema.optional(),
  active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  const auth = await requireModulePermission(req, "team", "edit", { requireWrite: true });
  if (!auth.ok) return auth.response;
  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  const passwordHash = d.password ? hashPassword(d.password) : null;
  try {
    await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const exists = await client.query(
        "SELECT id FROM inv.company_member WHERE company_id = $1 AND id = $2",
        [auth.session.companyId, d.id],
      );
      if (exists.rowCount === 0) throw new AppError("NOT_FOUND", "Team member not found.", 404);
      await client.query(
        `UPDATE inv.company_member
         SET display_name = coalesce($3, display_name),
             email = coalesce($4, email),
             role = coalesce($5, role),
             can_view_cost = coalesce($6, can_view_cost),
             permissions = coalesce($7::jsonb, permissions),
             active = coalesce($8, active),
             password_hash = coalesce($9, password_hash),
             updated_at = now()
         WHERE company_id = $1 AND id = $2`,
        [
          auth.session.companyId,
          d.id,
          d.displayName ?? null,
          d.email !== undefined ? (d.email || null) : null,
          d.role ?? null,
          d.canViewCost ?? null,
          d.permissions ? JSON.stringify(d.permissions) : null,
          d.active ?? null,
          passwordHash,
        ],
      );
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if ((err as { code?: string })?.code === "23505") {
      return NextResponse.json(
        { ok: false, code: "EMAIL_EXISTS", message: "An active team member already uses this email." },
        { status: 409 },
      );
    }
    return handleApiError(err);
  }
}
