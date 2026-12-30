import { NextRequest, NextResponse } from "next/server";
import { requireOwnerCompany, runInTenantTx, type OwnerAuthResult } from "./auth";
import {
  hasPermission,
  type RbacModule,
  type RbacAction,
  type PermissionMatrix,
  type TeamRole,
} from "@/lib/domain/rbac";

export type RbacAuthResult =
  | {
      ok: true;
      session: Extract<OwnerAuthResult, { ok: true }>["session"];
      pool: Extract<OwnerAuthResult, { ok: true }>["pool"];
      role: TeamRole;
      canViewCost: boolean;
    }
  | { ok: false; response: NextResponse };

/**
 * Server-side permission check wrapping requireOwnerCompany.
 * - Preserves full access for the company Owner (or when no company_member row matches the login email).
 * - Blocks revoked members (active = false) with 403 MEMBER_REVOKED.
 * - Blocks unauthorized module/action calls with 403 FORBIDDEN.
 * - Gracefully allows the Owner through if migration 015_team_rbac.sql has not been applied yet.
 */
export async function requireModulePermission(
  req: NextRequest,
  module: RbacModule,
  action: RbacAction,
  opts: { requireWrite?: boolean } = {},
): Promise<RbacAuthResult> {
  const auth = await requireOwnerCompany(req, opts);
  if (!auth.ok) return auth;

  try {
    const member = await runInTenantTx(auth.pool, auth.session.companyId, async (client) => {
      const res = await client.query<{
        role: TeamRole;
        permissions: PermissionMatrix | null;
        can_view_cost: boolean;
        active: boolean;
      }>(
        `SELECT role, permissions, can_view_cost, active
         FROM inv.company_member
         WHERE company_id = $1 AND lower(email) = lower($2)
         LIMIT 1`,
        [auth.session.companyId, auth.session.email],
      );
      return res.rows[0] ?? null;
    });

    if (!member) {
      // Authenticated company owner with no restricting member row
      return { ok: true, session: auth.session, pool: auth.pool, role: "owner", canViewCost: true };
    }

    if (!member.active) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, code: "MEMBER_REVOKED", message: "Your team access has been revoked by the owner." },
          { status: 403 },
        ),
      };
    }

    if (!hasPermission(member.role, member.permissions, module, action)) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, code: "FORBIDDEN", message: `You do not have permission to ${action} in ${module}.` },
          { status: 403 },
        ),
      };
    }

    return {
      ok: true,
      session: auth.session,
      pool: auth.pool,
      role: member.role,
      canViewCost: member.role === "owner" ? true : member.can_view_cost,
    };
  } catch (err) {
    // Graceful fallback if migration 015_team_rbac.sql hasn't been applied on this database yet
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === "42P01") {
      return { ok: true, session: auth.session, pool: auth.pool, role: "owner", canViewCost: true };
    }
    throw err;
  }
}
