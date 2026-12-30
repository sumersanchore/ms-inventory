/**
 * Shared RBAC Role Presets & Permission Matrix Helpers.
 * Pure, browser-safe, zero server dependencies.
 */

export const RBAC_MODULES = [
  { key: "items", label: "Items & Catalog" },
  { key: "stock", label: "Stock & Warehouse" },
  { key: "purchases", label: "Purchases (Buying)" },
  { key: "sales", label: "Sales & Invoices" },
  { key: "finance", label: "Payments & Expenses" },
  { key: "production", label: "Factory / BOM" },
  { key: "job_work", label: "Job Work" },
  { key: "tools", label: "Tools & Assets" },
  { key: "reports", label: "Reports" },
  { key: "settings", label: "Settings & Tax" },
  { key: "team", label: "Team & Access" },
] as const;

export type RbacModule = (typeof RBAC_MODULES)[number]["key"];

export const RBAC_ACTIONS = ["view", "create", "edit", "approve", "export"] as const;
export type RbacAction = (typeof RBAC_ACTIONS)[number];

export type PermissionMatrix = Partial<Record<RbacModule, RbacAction[]>>;

export type TeamRole =
  | "owner"
  | "storekeeper"
  | "purchase_manager"
  | "sales_manager"
  | "production_qc"
  | "accountant";

export interface RolePreset {
  role: TeamRole;
  label: string;
  demoName: string;
  demoEmail: string;
  description: string;
  canViewCost: boolean;
  permissions: PermissionMatrix;
}

const ALL_ACTIONS: RbacAction[] = ["view", "create", "edit", "approve", "export"];
const BASIC_WRITE: RbacAction[] = ["view", "create", "edit"];
const VIEW_EXPORT: RbacAction[] = ["view", "export"];
const VIEW_ONLY: RbacAction[] = ["view"];

export const ROLE_PRESETS: Record<TeamRole, RolePreset> = {
  owner: {
    role: "owner",
    label: "Owner",
    demoName: "Owner (Full Admin)",
    demoEmail: "owner@demo.local",
    description: "Full access to every module, costs, team permissions, billing, and audit logs.",
    canViewCost: true,
    permissions: Object.fromEntries(RBAC_MODULES.map((m) => [m.key, [...ALL_ACTIONS]])),
  },
  storekeeper: {
    role: "storekeeper",
    label: "Storekeeper",
    demoName: "Suresh Solanki",
    demoEmail: "suresh.store@demo.local",
    description: "Manages stock, transfers, physical count, GRN receiving, scan labels, and tools. Costs & billing hidden.",
    canViewCost: false,
    permissions: {
      items: VIEW_ONLY,
      stock: ["view", "create", "edit"],
      purchases: ["view", "create"],
      tools: BASIC_WRITE,
    },
  },
  purchase_manager: {
    role: "purchase_manager",
    label: "Purchase Manager",
    demoName: "Ramesh Mehta",
    demoEmail: "ramesh.buy@demo.local",
    description: "Handles suppliers, POs, GRN, vendor bills, and reorder alerts. Sales & team hidden.",
    canViewCost: true,
    permissions: {
      items: ["view", "create"],
      stock: VIEW_ONLY,
      purchases: [...ALL_ACTIONS],
      reports: VIEW_EXPORT,
    },
  },
  sales_manager: {
    role: "sales_manager",
    label: "Sales Manager",
    demoName: "Priya Shah",
    demoEmail: "priya.sales@demo.local",
    description: "Handles customers, quotes, sales orders, dispatch, invoices, and returns. Buying costs hidden.",
    canViewCost: false,
    permissions: {
      items: VIEW_ONLY,
      stock: VIEW_ONLY,
      sales: [...ALL_ACTIONS],
      reports: VIEW_ONLY,
    },
  },
  production_qc: {
    role: "production_qc",
    label: "Production / QC",
    demoName: "Vikram Desai",
    demoEmail: "vikram.prod@demo.local",
    description: "Manages BOM recipes, work orders, material issue/output, QC holds, job work, and tools.",
    canViewCost: false,
    permissions: {
      items: VIEW_ONLY,
      stock: ["view", "create"],
      production: [...ALL_ACTIONS],
      job_work: BASIC_WRITE,
      tools: BASIC_WRITE,
    },
  },
  accountant: {
    role: "accountant",
    label: "Accountant",
    demoName: "Kiran Joshi",
    demoEmail: "kiran.accounts@demo.local",
    description: "Handles invoices, bills, payments, expenses, party statements, reports, and tax view.",
    canViewCost: true,
    permissions: {
      items: VIEW_ONLY,
      stock: VIEW_ONLY,
      purchases: VIEW_EXPORT,
      sales: VIEW_EXPORT,
      finance: [...ALL_ACTIONS],
      reports: VIEW_EXPORT,
      settings: VIEW_ONLY,
    },
  },
};

export const ROLE_LIST: RolePreset[] = Object.values(ROLE_PRESETS);

export function hasPermission(
  role: TeamRole,
  permissions: PermissionMatrix | null | undefined,
  mod: RbacModule,
  action: RbacAction = "view",
): boolean {
  if (role === "owner") return true;
  const list = permissions?.[mod];
  return Array.isArray(list) && list.includes(action);
}

/**
 * Maps sidebar group keys to their corresponding RBAC module key.
 */
export function navGroupAllowed(
  role: TeamRole,
  permissions: PermissionMatrix | null | undefined,
  groupKey: string,
): boolean {
  if (role === "owner") return true;
  switch (groupKey) {
    case "items":
      return hasPermission(role, permissions, "items", "view");
    case "inventory":
      return hasPermission(role, permissions, "stock", "view");
    case "sales":
      return hasPermission(role, permissions, "sales", "view");
    case "purchases":
      return hasPermission(role, permissions, "purchases", "view");
    case "payments":
      return hasPermission(role, permissions, "finance", "view");
    case "factory":
      return (
        hasPermission(role, permissions, "production", "view") ||
        hasPermission(role, permissions, "job_work", "view") ||
        hasPermission(role, permissions, "tools", "view")
      );
    case "reports":
      return hasPermission(role, permissions, "reports", "view");
    case "settings":
      return (
        hasPermission(role, permissions, "settings", "view") ||
        hasPermission(role, permissions, "team", "view")
      );
    default:
      return true;
  }
}

export const ACTIVE_ROLE_PREVIEW_KEY = "ms-demo-role";

export function getDemoRolePreview(): TeamRole {
  if (typeof window === "undefined") return "owner";
  const v = window.localStorage.getItem(ACTIVE_ROLE_PREVIEW_KEY);
  return v && v in ROLE_PRESETS ? (v as TeamRole) : "owner";
}

export function setDemoRolePreview(role: TeamRole): void {
  if (typeof window === "undefined") return;
  if (role === "owner") window.localStorage.removeItem(ACTIVE_ROLE_PREVIEW_KEY);
  else window.localStorage.setItem(ACTIVE_ROLE_PREVIEW_KEY, role);
}
