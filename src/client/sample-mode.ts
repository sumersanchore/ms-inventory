import { ROLE_LIST, ROLE_PRESETS, type PermissionMatrix, type TeamRole } from "@/lib/domain/rbac";
import {
  STEEL_BRANDS,
  STEEL_CATEGORIES,
  STEEL_EMPLOYEES,
  STEEL_ITEMS,
  STEEL_PARTIES,
  STEEL_UNITS,
} from "@/lib/sample/steel-alloys-data";

export const SAMPLE_MODE_KEY = "ms-sample-mode";
const SAMPLE_SANDBOX_KEY = "ms-sample-sandbox";

export function isSampleModeEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(SAMPLE_MODE_KEY) === "1";
}

export function setSampleModeEnabled(on: boolean): void {
  if (typeof window === "undefined") return;
  if (on) {
    window.localStorage.setItem(SAMPLE_MODE_KEY, "1");
  } else {
    window.localStorage.removeItem(SAMPLE_MODE_KEY);
    window.localStorage.removeItem(SAMPLE_SANDBOX_KEY);
    cachedDataset = null;
  }
}

// Deterministic IDs so links between items, categories, parties & docs match cleanly
const mkId = (prefix: string, idx: number) =>
  `00000000-0000-4000-8000-${prefix}${String(idx + 1).padStart(10, "0")}`;

const daysAgo = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
};

function buildDataset() {
  const warehouses = [
    { id: mkId("10", 0), code: "MAIN", name: "Main Plant (Ahmedabad)" },
    { id: mkId("10", 1), code: "YARD2", name: "Vatva Yard 2 (Dispatch)" },
  ];

  const locations = [
    { id: mkId("11", 0), code: "MAIN-SELLABLE", name: "Main Plant · Sellable", bucket: "sellable", warehouse_id: warehouses[0]!.id, warehouse_name: warehouses[0]!.name },
    { id: mkId("11", 1), code: "MAIN-HOLD", name: "Main Plant · QC Hold", bucket: "hold", warehouse_id: warehouses[0]!.id, warehouse_name: warehouses[0]!.name },
    { id: mkId("11", 2), code: "YARD2-SELLABLE", name: "Vatva Yard 2 · Sellable", bucket: "sellable", warehouse_id: warehouses[1]!.id, warehouse_name: warehouses[1]!.name },
  ];

  const units = STEEL_UNITS.map((u, i) => ({
    id: mkId("12", i),
    symbol: u.symbol,
    name: u.symbol,
    places: u.places,
    version: "1",
  }));
  const unitBySym = new Map(units.map((u) => [u.symbol, u]));

  const categories = STEEL_CATEGORIES.map((name, i) => ({
    id: mkId("13", i),
    name,
    parent_id: null,
    archived_at: null,
    version: "1",
  }));
  const catByName = new Map<string, (typeof categories)[number]>(categories.map((c) => [c.name, c]));

  const brands = STEEL_BRANDS.map((name, i) => ({
    id: mkId("14", i),
    name,
    archived_at: null,
    version: "1",
  }));
  const brandByName = new Map<string, (typeof brands)[number]>(brands.map((b) => [b.name, b]));

  const employees = STEEL_EMPLOYEES.map((e, i) => ({
    id: mkId("15", i),
    code: e.code,
    name: e.name,
    department: e.department,
    inactive_at: null,
    version: "1",
  }));

  const parties = STEEL_PARTIES.map((p, i) => ({
    id: mkId("16", i),
    code: p.code,
    name: p.name,
    customer: p.customer,
    supplier: p.supplier,
    gst_status: "registered",
    gstin: p.gstin,
    phone: p.phone,
    email: p.email,
    credit_days: p.creditDays,
    credit_limit: p.customer ? "1500000.00" : null,
    addresses: [{ kind: "billing", line1: p.line1, city: p.city, state_code: p.stateCode, pin_code: p.pinCode }],
    dues: [],
    version: "1",
  }));
  const partyByCode = new Map(parties.map((p) => [p.code, p]));

  const items = STEEL_ITEMS.map((it, i) => {
    const unit = unitBySym.get(it.unit)!;
    const cat = catByName.get(it.category);
    const brand = brandByName.get(it.brand);
    const sup = partyByCode.get(it.preferredSupplierCode);
    const owned = it.stockQty + (it.holdQty ?? 0);
    return {
      id: mkId("20", i),
      sku: it.sku,
      name: it.name,
      kind: it.kind,
      base_unit_id: unit.id,
      unit_symbol: unit.symbol,
      unit_places: unit.places,
      tracking: it.tracking,
      specs: it.specs,
      dimensions: {},
      category_id: cat?.id ?? null,
      category_name: cat?.name ?? null,
      brand_id: brand?.id ?? null,
      brand_name: brand?.name ?? null,
      hsn_sac: it.hsn,
      tax_rate: String(it.taxRate),
      purchase_rate: it.purchaseRate.toFixed(2),
      sales_rate: it.salesRate.toFixed(2),
      mrp: it.mrp.toFixed(2),
      last_cost: it.purchaseRate.toFixed(2),
      preferred_supplier_id: sup?.id ?? null,
      supplier_name: sup?.name ?? null,
      lead_time_days: it.leadTimeDays,
      min_order_qty: String(it.minOrderQty),
      description: it.description,
      owned_qty: owned.toFixed(6),
      carrying_value: (owned * it.purchaseRate).toFixed(6),
      barcode: it.barcode,
      posted: false,
      version: "1",
    };
  });
  const itemBySku = new Map(items.map((it) => [it.sku, it]));

  const reorderRules = STEEL_ITEMS.map((it, i) => {
    const item = itemBySku.get(it.sku)!;
    return {
      id: mkId("21", i),
      item_id: item.id,
      sku: item.sku,
      item_name: item.name,
      warehouse_id: warehouses[0]!.id,
      warehouse_name: warehouses[0]!.name,
      reorder_level: String(it.reorderLevel),
      target_level: String(it.targetLevel),
      safety_stock: String(Math.round(it.reorderLevel * 0.25)),
      preferred_supplier_id: item.preferred_supplier_id,
    };
  });

  const balances = STEEL_ITEMS.flatMap((it, i) => {
    const item = itemBySku.get(it.sku)!;
    const rows: Record<string, unknown>[] = [];
    if (it.stockQty > 0) {
      rows.push({
        item_id: item.id,
        key_id: mkId("22", i),
        location_id: locations[0]!.id,
        sku: item.sku,
        name: item.name,
        tracking_code: it.tracking === "lot" ? `${it.sku}-HT01` : "",
        blocked: false,
        unit_symbol: item.unit_symbol,
        location_code: locations[0]!.code,
        bucket: "sellable",
        warehouse_name: warehouses[0]!.name,
        qty: it.stockQty.toFixed(6),
        reserved: "0.000000",
        available: it.stockQty.toFixed(6),
        avg_cost: it.purchaseRate.toFixed(6),
      });
    }
    if (it.holdQty && it.holdQty > 0) {
      rows.push({
        item_id: item.id,
        key_id: mkId("23", i),
        location_id: locations[1]!.id,
        sku: item.sku,
        name: item.name,
        tracking_code: `${it.sku}-HT02`,
        blocked: false,
        unit_symbol: item.unit_symbol,
        location_code: locations[1]!.code,
        bucket: "hold",
        warehouse_name: warehouses[0]!.name,
        qty: it.holdQty.toFixed(6),
        reserved: "0.000000",
        available: "0.000000",
        avg_cost: it.purchaseRate.toFixed(6),
      });
    }
    return rows;
  });

  const purchaseDocs = [
    { id: mkId("30", 0), kind: "purchase_order", state: "confirmed", number: "SSA-PO-001", business_date: daysAgo(12), party_name: "Ahmedabad Induction Melt", external_ref: "PO-MAY-01", total_qty: "3000.000000", total_amount: "486000.00", snapshot: { total: "486000.00", warehouseId: warehouses[0]!.id }, lines: [{ id: mkId("31", 0), item_id: itemBySku.get("SSA-ING-304")!.id, name: "SS 304 Bottom-Poured Ingot", qty: "3000.000000" }] },
    { id: mkId("30", 1), kind: "purchase_order", state: "partial", number: "SSA-PO-002", business_date: daysAgo(6), party_name: "Gujarat Ferro Alloys", external_ref: "PO-MAY-02", total_qty: "500.000000", total_amount: "171100.00", snapshot: { total: "171100.00", warehouseId: warehouses[0]!.id }, lines: [{ id: mkId("31", 1), item_id: itemBySku.get("SSA-RB-316L-40")!.id, name: "SS 316L Round Bar 40mm", qty: "500.000000" }] },
    { id: mkId("30", 2), kind: "grn", state: "posted", number: "SSA-GRN-001", business_date: daysAgo(9), party_name: "Ahmedabad Induction Melt", external_ref: "DC-8841", total_qty: "2000.000000", total_amount: "324000.00", snapshot: { total: "324000.00", warehouseId: warehouses[0]!.id }, lines: [{ id: mkId("31", 2), item_id: itemBySku.get("SSA-ING-304")!.id, name: "SS 304 Bottom-Poured Ingot", qty: "2000.000000" }] },
    { id: mkId("30", 3), kind: "purchase_bill", state: "posted", number: "SSA-BILL-001", business_date: daysAgo(8), party_name: "Ahmedabad Induction Melt", external_ref: "AIM/26-27/114", total_qty: "2000.000000", total_amount: "382320.00", snapshot: { total: "382320.00", taxable: "324000.00", tax: "58320.00" }, lines: [] },
    { id: mkId("30", 4), kind: "purchase_return", state: "posted", number: "SSA-PR-001", business_date: daysAgo(4), party_name: "Gujarat Ferro Alloys", external_ref: null, total_qty: "50.000000", total_amount: "9750.00", snapshot: { total: "9750.00" }, lines: [] },
    { id: mkId("30", 5), kind: "vendor_credit", state: "posted", number: "SSA-VC-001", business_date: daysAgo(3), party_name: "Gujarat Ferro Alloys", external_ref: null, total_qty: "0", total_amount: "9750.00", snapshot: { amount: "9750.00", notes: "Surface defect return credit" }, lines: [] },
  ];

  const inspections = [
    { id: mkId("32", 0), doc_number: "SSA-GRN-001", item_name: "SS 304 Bottom-Poured Ingot", passed_qty: "1850.000000", rejected_qty: "150.000000", disposition: "partial", inspected_at: new Date().toISOString() },
  ];

  const cus1 = partyByCode.get("SSA-CUS01") ?? parties[0]!;
  const cus2 = partyByCode.get("SSA-CUS02") ?? parties[0]!;
  const cus3 = partyByCode.get("SSA-CUS03") ?? parties[0]!;
  const cus4 = partyByCode.get("SSA-CUS04") ?? parties[0]!;
  const cus5 = partyByCode.get("SSA-CUS05") ?? parties[0]!;
  const bar304 = itemBySku.get("SSA-RB-304-25") ?? items[0]!;
  const bar316 = itemBySku.get("SSA-RB-316L-40") ?? items[1]!;
  const barEn8 = itemBySku.get("SSA-AL-EN8-40") ?? items[2]!;

  const salesDocs = [
    { id: mkId("40", 0), kind: "quote", state: "confirmed", number: "SSA-QT-001", business_date: daysAgo(5), party_id: cus1.id, party_name: cus1.name, total_qty: "1000.000000", total_amount: "280840.00", snapshot: { total: "280840.00" }, lines: [] },
    {
      id: mkId("40", 1), kind: "sale_order", state: "confirmed", number: "SSA-SO-001", business_date: daysAgo(4),
      party_id: cus2.id, party_name: cus2.name, total_qty: "500.000000", total_amount: "201780.00",
      snapshot: { total: "201780.00" },
      lines: [
        { id: mkId("41", 0), sku: bar316.sku, item_name: bar316.name, unit_symbol: bar316.unit_symbol, hsn_sac: bar316.hsn_sac, qty: "500.000000", rate: "342.00", net: "171000.00", tax: "30780.00", tax_rate: "18" },
      ],
    },
    { id: mkId("40", 2), kind: "sale_order", state: "partial", number: "SSA-SO-002", business_date: daysAgo(2), party_id: cus3.id, party_name: cus3.name, total_qty: "1200.000000", total_amount: "152928.00", snapshot: { total: "152928.00" }, lines: [] },
    {
      id: mkId("40", 3), kind: "dispatch", state: "posted", number: "SSA-CH-001", business_date: daysAgo(2),
      party_id: cus3.id, party_name: cus3.name, total_qty: "1000.000000", total_amount: "127440.00",
      snapshot: { total: "127440.00" },
      lines: [
        { id: mkId("41", 1), sku: barEn8.sku, item_name: barEn8.name, unit_symbol: barEn8.unit_symbol, hsn_sac: barEn8.hsn_sac, qty: "1000.000000", rate: "108.00", net: "108000.00", tax: "19440.00", tax_rate: "18" },
      ],
    },
    {
      id: mkId("40", 4), kind: "sell_now", state: "posted", number: "SSA-INV-001", business_date: daysAgo(1), due_on: daysAgo(-29),
      party_id: cus4.id, party_name: cus4.name, party_gstin: cus4.gstin, party_phone: cus4.phone,
      party_address: `${cus4.addresses[0]?.line1}, ${cus4.addresses[0]?.city} ${cus4.addresses[0]?.pin_code}`, party_state_code: cus4.addresses[0]?.state_code,
      open_amount: "140420.00", paid_amount: "100000.00", balance_due: "40420.00", payment_status: "partial",
      total_qty: "500.000000", total_amount: "140420.00",
      snapshot: {
        gross: "121000.00", discountTotal: "2000.00", net: "119000.00",
        tax: "21420.00", cgst: "10710.00", sgst: "10710.00", igst: "0.00",
        freight: "0.00", roundOff: "0.00", total: "140420.00",
        supplyType: "intra", dueOn: daysAgo(-29), terms: "Net 30", poRef: "KPS/PO/882", vehicleNo: "GJ-01-HT-4410",
        notes: "Material test certificate (MTC) attached with dispatch.",
      },
      lines: [
        { id: mkId("42", 0), sku: bar304.sku, item_name: bar304.name, unit_symbol: bar304.unit_symbol, hsn_sac: bar304.hsn_sac, qty: "300.000000", rate: "240.00", net: "70000.00", tax: "12600.00", tax_rate: "18", cgst: "6300.00", sgst: "6300.00", igst: "0.00" },
        { id: mkId("42", 1), sku: barEn8.sku, item_name: barEn8.name, unit_symbol: barEn8.unit_symbol, hsn_sac: barEn8.hsn_sac, qty: "200.000000", rate: "245.00", net: "49000.00", tax: "8820.00", tax_rate: "18", cgst: "4410.00", sgst: "4410.00", igst: "0.00" },
      ],
    },
    {
      id: mkId("40", 5), kind: "invoice", state: "posted", number: "SSA-INV-002", business_date: daysAgo(18), due_on: daysAgo(3),
      party_id: cus5.id, party_name: cus5.name, party_gstin: cus5.gstin, party_phone: cus5.phone,
      party_address: `${cus5.addresses[0]?.line1}, ${cus5.addresses[0]?.city} ${cus5.addresses[0]?.pin_code}`, party_state_code: cus5.addresses[0]?.state_code,
      open_amount: "111392.00", paid_amount: "0.00", balance_due: "111392.00", payment_status: "overdue",
      total_qty: "800.000000", total_amount: "111392.00",
      snapshot: {
        gross: "94400.00", discountTotal: "0.00", net: "94400.00",
        tax: "16992.00", cgst: "0.00", sgst: "0.00", igst: "16992.00",
        freight: "0.00", roundOff: "0.00", total: "111392.00",
        supplyType: "inter", dueOn: daysAgo(3), terms: "Net 15", poRef: "VAC-991", vehicleNo: "MH-12-PQ-2041",
      },
      lines: [
        { id: mkId("42", 2), sku: barEn8.sku, item_name: barEn8.name, unit_symbol: barEn8.unit_symbol, hsn_sac: barEn8.hsn_sac, qty: "800.000000", rate: "118.00", net: "94400.00", tax: "16992.00", tax_rate: "18", cgst: "0.00", sgst: "0.00", igst: "16992.00" },
      ],
    },
    {
      id: mkId("40", 7), kind: "sell_now", state: "posted", number: "SSA-INV-003", business_date: daysAgo(6), due_on: daysAgo(-9),
      party_id: cus1.id, party_name: cus1.name, party_gstin: cus1.gstin, party_phone: cus1.phone,
      party_address: `${cus1.addresses[0]?.line1}, ${cus1.addresses[0]?.city} ${cus1.addresses[0]?.pin_code}`, party_state_code: cus1.addresses[0]?.state_code,
      open_amount: "201780.00", paid_amount: "201780.00", balance_due: "0.00", payment_status: "paid",
      total_qty: "500.000000", total_amount: "201780.00",
      snapshot: {
        gross: "171000.00", discountTotal: "0.00", net: "171000.00",
        tax: "30780.00", cgst: "15390.00", sgst: "15390.00", igst: "0.00",
        freight: "0.00", roundOff: "0.00", total: "201780.00",
        supplyType: "intra", dueOn: daysAgo(-9), terms: "Net 15", poRef: "AF-2026-14",
      },
      lines: [
        { id: mkId("42", 3), sku: bar316.sku, item_name: bar316.name, unit_symbol: bar316.unit_symbol, hsn_sac: bar316.hsn_sac, qty: "500.000000", rate: "342.00", net: "171000.00", tax: "30780.00", tax_rate: "18", cgst: "15390.00", sgst: "15390.00", igst: "0.00" },
      ],
    },
    { id: mkId("40", 6), kind: "sales_return", state: "posted", number: "SSA-SR-001", business_date: daysAgo(1), party_id: cus1.id, party_name: cus1.name, total_qty: "40.000000", total_amount: "9520.00", snapshot: { total: "9520.00" }, lines: [] },
  ];

  const payments = [
    { id: mkId("50", 0), number: "SSA-REC-001", business_date: daysAgo(1), party_name: "Kaveri Pump Systems", direction: "in", mode: "bank_transfer", reference_no: "UTR2026122401", amount: "100000.00", unallocated: "0.00" },
    { id: mkId("50", 1), number: "SSA-PAY-001", business_date: daysAgo(5), party_name: "Ahmedabad Induction Melt", direction: "out", mode: "bank_transfer", reference_no: "NEFT994210", amount: "200000.00", unallocated: "0.00" },
  ];

  const openAmounts = [
    { doc_id: mkId("30", 3), doc_number: "SSA-BILL-001", party_id: partyByCode.get("SSA-SUP03")!.id, side: "AP", balance_due: "182320.00" },
    { doc_id: mkId("40", 4), doc_number: "SSA-INV-001", party_id: partyByCode.get("SSA-CUS04")!.id, side: "AR", balance_due: "40420.00" },
    { doc_id: mkId("40", 5), doc_number: "SSA-INV-002", party_id: partyByCode.get("SSA-CUS05")!.id, side: "AR", balance_due: "111392.00" },
  ];

  const allocations = [
    { id: mkId("51", 0), debit_number: "SSA-INV-001", credit_number: "SSA-REC-001", amount: "100000.00", is_voided: false },
    { id: mkId("51", 1), debit_number: "SSA-BILL-001", credit_number: "SSA-PAY-001", amount: "200000.00", is_voided: false },
  ];

  const expenses = [
    { id: mkId("52", 0), number: "SSA-EXP-001", business_date: daysAgo(7), party_name: null, snapshot: { category: "Electricity & Power", amount: "48500.00", notes: "Induction furnace power bill" } },
    { id: mkId("52", 1), number: "SSA-EXP-002", business_date: daysAgo(3), party_name: null, snapshot: { category: "Freight & Transport", amount: "18200.00", notes: "Ahmedabad to Rajkot steel dispatch" } },
    { id: mkId("52", 2), number: "SSA-EXP-003", business_date: daysAgo(2), party_name: null, snapshot: { category: "Repairs & Maintenance", amount: "9400.00", notes: "EOT crane wire rope servicing" } },
  ];

  const transfers = [
    { id: mkId("53", 0), number: "SSA-TR-001", state: "partial", business_date: daysAgo(2), sku: "SSA-RB-304-25", item_name: "SS 304 Round Bar 25mm", shipped_qty: "500.000000", received_qty: "300.000000", snapshot: { toLocationId: locations[2]!.id } },
    { id: mkId("53", 1), number: "SSA-TR-002", state: "closed", business_date: daysAgo(5), sku: "SSA-AL-EN8-40", item_name: "EN8 Carbon Steel Round Bar 40mm", shipped_qty: "1000.000000", received_qty: "1000.000000", snapshot: { toLocationId: locations[2]!.id } },
  ];

  const teamMembers = ROLE_LIST.map((r, i) => ({
    id: mkId("80", i),
    employee_id: null,
    display_name: r.demoName,
    email: r.demoEmail,
    role: r.role as TeamRole,
    permissions: r.permissions as PermissionMatrix,
    can_view_cost: r.canViewCost,
    active: true,
  }));

  const teamActivity = [
    { id: mkId("81", 0), actor_name: "Suresh Solanki", action: "grn_receive", subject: "SSA-GRN-001", reason: "Received 2,000 kg SS 304 Ingots", at_time: new Date(Date.now() - 1800000).toISOString() },
    { id: mkId("81", 1), actor_name: "Priya Shah", action: "sell_now", subject: "SSA-INV-001", reason: "Billed Kaveri Pump Systems (₹1,40,420)", at_time: new Date(Date.now() - 5400000).toISOString() },
    { id: mkId("81", 2), actor_name: "Vikram Desai", action: "work_order_issue", subject: "SSA-WO-001", reason: "Issued 650 kg raw material to plant", at_time: new Date(Date.now() - 10800000).toISOString() },
    { id: mkId("81", 3), actor_name: "Kiran Joshi", action: "payment_recorded", subject: "SSA-REC-001", reason: "Recorded ₹1,00,000 bank receipt", at_time: new Date(Date.now() - 21600000).toISOString() },
    { id: mkId("81", 4), actor_name: "Ramesh Mehta", action: "po_create", subject: "SSA-PO-002", reason: "Ordered 500 kg SS 316L Round Bar", at_time: new Date(Date.now() - 43200000).toISOString() },
  ];

  const totalStockValue = items.reduce((s, it) => s + Number(it.carrying_value), 0);
  const lowCount = STEEL_ITEMS.filter((it) => it.stockQty + (it.holdQty ?? 0) <= it.reorderLevel).length;

  return {
    warehouses,
    locations,
    units,
    categories,
    brands,
    employees,
    parties,
    items,
    reorderRules,
    balances,
    purchaseDocs,
    inspections,
    salesDocs,
    payments,
    openAmounts,
    allocations,
    expenses,
    transfers,
    teamMembers,
    teamActivity,
    totalStockValue,
    lowCount,
  };
}

let cachedDataset: ReturnType<typeof buildDataset> | null = null;
function ds() {
  if (!cachedDataset) {
    cachedDataset = buildDataset();
    // Restore any locally created sample invoices/payments saved during this preview session
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(SAMPLE_SANDBOX_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as {
            salesDocs?: typeof cachedDataset.salesDocs;
            purchaseDocs?: typeof cachedDataset.purchaseDocs;
            payments?: typeof cachedDataset.payments;
            expenses?: typeof cachedDataset.expenses;
            items?: typeof cachedDataset.items;
            parties?: typeof cachedDataset.parties;
            transfers?: typeof cachedDataset.transfers;
            teamMembers?: typeof cachedDataset.teamMembers;
          };
          if (Array.isArray(saved.salesDocs)) cachedDataset.salesDocs = saved.salesDocs;
          if (Array.isArray(saved.purchaseDocs)) cachedDataset.purchaseDocs = saved.purchaseDocs;
          if (Array.isArray(saved.payments)) cachedDataset.payments = saved.payments;
          if (Array.isArray(saved.expenses)) cachedDataset.expenses = saved.expenses;
          if (Array.isArray(saved.items)) cachedDataset.items = saved.items;
          if (Array.isArray(saved.parties)) cachedDataset.parties = saved.parties;
          if (Array.isArray(saved.transfers)) cachedDataset.transfers = saved.transfers;
          if (Array.isArray(saved.teamMembers)) cachedDataset.teamMembers = saved.teamMembers;
        }
      } catch {
        // Ignore corrupted local preview cache
      }
    }
  }
  return cachedDataset;
}

function persistLocalSandbox() {
  if (typeof window === "undefined" || !cachedDataset) return;
  try {
    window.localStorage.setItem(
      SAMPLE_SANDBOX_KEY,
      JSON.stringify({
        salesDocs: cachedDataset.salesDocs,
        purchaseDocs: cachedDataset.purchaseDocs,
        payments: cachedDataset.payments,
        expenses: cachedDataset.expenses,
        items: cachedDataset.items,
        parties: cachedDataset.parties,
        transfers: cachedDataset.transfers,
        teamMembers: cachedDataset.teamMembers,
      }),
    );
  } catch {
    // Ignore quota errors
  }
}

function handleSamplePost(urlStr: string, bodyText: string | undefined): Record<string, unknown> | null {
  let url: URL;
  try {
    url = new URL(urlStr, window.location.origin);
  } catch {
    return null;
  }
  const p = url.pathname;
  let payload: Record<string, unknown> = {};
  try {
    payload = bodyText ? (JSON.parse(bodyText) as Record<string, unknown>) : {};
  } catch {
    return null;
  }

  const d = ds();
  const today = new Date().toISOString().slice(0, 10);

  if (p === "/api/v1/sales") {
    const action = String(payload.action ?? "");
    if (action === "doc_cancel") {
      const targetId = String(payload.docId ?? "");
      const doc = d.salesDocs.find((x) => x.id === targetId);
      if (doc) {
        doc.state = "cancelled";
        persistLocalSandbox();
        return { ok: true, localOnly: true, documentId: targetId, number: doc.number, state: "cancelled" };
      }
      return { ok: false, message: "Document not found." };
    }
    const party = d.parties.find((pt) => pt.id === payload.partyId);
    const partyAddr = party?.addresses?.[0];
    const buyerState = partyAddr?.state_code || party?.gstin?.slice(0, 2) || "";
    const isIntra = buyerState === "24"; // Subhlaxmi Sample Co is Gujarat (24)
    const docId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (action === "sell_now" || action === "invoice_only") {
      const seq = d.salesDocs.filter((x) => x.kind === "sell_now" || x.kind === "invoice").length + 1;
      const number = `SSA-INV-L${String(seq).padStart(3, "0")}`;

      const rawLines = Array.isArray(payload.lines)
        ? (payload.lines as { itemId: string; qty: string; rate: string; discountPct?: number; taxRate?: number; hsnSac?: string }[])
        : payload.itemId && payload.qty
          ? [{ itemId: String(payload.itemId), qty: String(payload.qty), rate: String(payload.rate ?? "0"), discountPct: 0, taxRate: Number(payload.taxRate ?? 18) }]
          : [];

      let gross = 0;
      let discountTotal = 0;
      let net = 0;
      let cgst = 0;
      let sgst = 0;
      let igst = 0;
      let totalQty = 0;

      const builtLines = rawLines.map((l, idx) => {
        const it = d.items.find((x) => x.id === l.itemId);
        const qty = Number(l.qty) || 0;
        const rate = Number(l.rate) || 0;
        const g = qty * rate;
        const disc = g * ((Number(l.discountPct) || 0) / 100);
        const lNet = g - disc;
        const tRate = Number(l.taxRate ?? it?.tax_rate ?? 18);
        const lTax = lNet * (tRate / 100);
        const lCgst = isIntra ? lTax / 2 : 0;
        const lSgst = isIntra ? lTax / 2 : 0;
        const lIgst = isIntra ? 0 : lTax;
        gross += g;
        discountTotal += disc;
        net += lNet;
        cgst += lCgst;
        sgst += lSgst;
        igst += lIgst;
        totalQty += qty;

        // Deduct local preview stock for Sell Now
        if (action === "sell_now" && it) {
          const nextOwned = Math.max(0, Number(it.owned_qty) - qty);
          it.owned_qty = nextOwned.toFixed(6);
          it.carrying_value = (nextOwned * Number(it.purchase_rate)).toFixed(6);
        }

        return {
          id: `${docId}-l${idx}`,
          sku: it?.sku ?? "",
          item_name: it?.name ?? "Item",
          unit_symbol: it?.unit_symbol ?? "kg",
          hsn_sac: l.hsnSac || it?.hsn_sac || "",
          qty: qty.toFixed(6),
          rate: rate.toFixed(2),
          net: lNet.toFixed(2),
          tax: lTax.toFixed(2),
          tax_rate: String(tRate),
          cgst: lCgst.toFixed(2),
          sgst: lSgst.toFixed(2),
          igst: lIgst.toFixed(2),
        };
      });

      if (builtLines.length === 0) {
        net = Number(payload.amount ?? 0);
        gross = net;
        const tAmt = Number(payload.taxAmount ?? 0);
        cgst = isIntra ? tAmt / 2 : 0;
        sgst = isIntra ? tAmt / 2 : 0;
        igst = isIntra ? 0 : tAmt;
      }

      const tax = cgst + sgst + igst;
      const freight = Number(payload.freight ?? 0);
      const pre = net + tax + freight;
      const total = payload.roundOff ? Math.round(pre) : pre;
      const roundOff = total - pre;
      const dueOn = String(payload.dueOn || today);

      const newDoc = {
        id: docId,
        kind: action === "sell_now" ? "sell_now" : "invoice",
        state: "posted",
        number,
        business_date: today,
        due_on: dueOn,
        party_id: party?.id ?? "",
        party_name: party?.name ?? "Customer",
        party_gstin: party?.gstin ?? "",
        party_phone: party?.phone ?? "",
        party_address: partyAddr ? `${partyAddr.line1}, ${partyAddr.city} ${partyAddr.pin_code}` : "",
        party_state_code: buyerState,
        open_amount: total.toFixed(2),
        paid_amount: "0.00",
        balance_due: total.toFixed(2),
        payment_status: "unpaid",
        total_qty: totalQty.toFixed(6),
        total_amount: total.toFixed(2),
        snapshot: {
          gross: gross.toFixed(2),
          discountTotal: discountTotal.toFixed(2),
          net: net.toFixed(2),
          tax: tax.toFixed(2),
          cgst: cgst.toFixed(2),
          sgst: sgst.toFixed(2),
          igst: igst.toFixed(2),
          freight: freight.toFixed(2),
          roundOff: roundOff.toFixed(2),
          total: total.toFixed(2),
          supplyType: isIntra ? "intra" : "inter",
          dueOn,
          terms: String(payload.terms ?? ""),
          poRef: String(payload.poRef ?? ""),
          vehicleNo: String(payload.vehicleNo ?? ""),
          notes: String(payload.notes ?? ""),
        },
        lines: builtLines,
      };
      d.salesDocs.unshift(newDoc as unknown as (typeof d.salesDocs)[number]);
      persistLocalSandbox();
      return { ok: true, localOnly: true, documentId: docId, number, total: total.toFixed(2) };
    }
  }

  if (p === "/api/v1/finance" && payload.action === "payment") {
    const targetId = String(payload.targetDocId ?? "");
    const amt = Number(payload.amount ?? 0);
    const num = `SSA-REC-L${String(d.payments.length + 1).padStart(3, "0")}`;
    const doc = d.salesDocs.find((x) => x.id === targetId) as unknown as {
      id: string;
      party_name?: string;
      open_amount?: string;
      paid_amount?: string;
      balance_due?: string;
      payment_status?: string;
    } | undefined;
    if (doc && amt > 0) {
      const nextPaid = Number(doc.paid_amount ?? 0) + amt;
      const open = Number(doc.open_amount ?? 0);
      const nextBal = Math.max(0, open - nextPaid);
      doc.paid_amount = nextPaid.toFixed(2);
      doc.balance_due = nextBal.toFixed(2);
      doc.payment_status = nextBal <= 0.005 ? "paid" : "partial";
    }
    d.payments.unshift({
      id: `local-pay-${Date.now()}`,
      number: num,
      business_date: today,
      party_name: doc?.party_name ?? "Customer",
      direction: String(payload.direction ?? "in"),
      mode: String(payload.mode ?? "bank_transfer"),
      reference_no: String(payload.referenceNo ?? ""),
      amount: amt.toFixed(2),
      unallocated: "0.00",
    });
    persistLocalSandbox();
    return { ok: true, localOnly: true, number: num };
  }

  // Other Sales actions (Quote, Sales Order, Dispatch, Return, Credit Note)
  if (p === "/api/v1/sales") {
    const action = String(payload.action ?? "");
    if (action === "doc_cancel") {
      const targetId = String(payload.docId ?? "");
      const doc = d.salesDocs.find((x) => x.id === targetId);
      if (doc) {
        doc.state = "cancelled";
        persistLocalSandbox();
        return { ok: true, localOnly: true, documentId: targetId, number: doc.number, state: "cancelled" };
      }
      return { ok: false, message: "Document not found." };
    }
    const party = d.parties.find((pt) => pt.id === payload.partyId);
    const docId = `local-s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const rawLines = Array.isArray(payload.lines)
      ? (payload.lines as { itemId: string; qty: string; rate: string; taxRate?: number }[])
      : payload.itemId && payload.qty
        ? [{ itemId: String(payload.itemId), qty: String(payload.qty), rate: String(payload.rate ?? "0"), taxRate: Number(payload.taxRate ?? 18) }]
        : [];
    let totalQty = 0;
    let totalAmt = 0;
    const lines = rawLines.map((l, idx) => {
      const it = d.items.find((x) => x.id === l.itemId);
      const qty = Number(l.qty) || 0;
      const rate = Number(l.rate) || 0;
      const net = qty * rate;
      const tax = net * ((Number(l.taxRate ?? 18)) / 100);
      totalQty += qty;
      totalAmt += net + tax;
      if (it && action === "dispatch_post") {
        const nextOwned = Math.max(0, Number(it.owned_qty) - qty);
        it.owned_qty = nextOwned.toFixed(6);
      } else if (it && action === "return_receive") {
        it.owned_qty = (Number(it.owned_qty) + qty).toFixed(6);
      }
      return {
        id: `${docId}-l${idx}`,
        sku: it?.sku ?? "",
        item_name: it?.name ?? "Item",
        unit_symbol: it?.unit_symbol ?? "kg",
        hsn_sac: it?.hsn_sac ?? "",
        qty: qty.toFixed(6),
        rate: rate.toFixed(2),
        net: net.toFixed(2),
        tax: tax.toFixed(2),
        tax_rate: String(l.taxRate ?? 18),
      };
    });
    const kindMap: Record<string, { kind: string; prefix: string; state: string }> = {
      quote_save: { kind: "quote", prefix: "SSA-QT-L", state: "confirmed" },
      order_confirm: { kind: "sale_order", prefix: "SSA-SO-L", state: "confirmed" },
      dispatch_post: { kind: "dispatch", prefix: "SSA-CH-L", state: "posted" },
      return_receive: { kind: "sales_return", prefix: "SSA-SR-L", state: "posted" },
      credit_note: { kind: "credit_note", prefix: "SSA-CN-L", state: "posted" },
    };
    const meta = kindMap[action];
    if (meta) {
      const seq = d.salesDocs.filter((x) => x.kind === meta.kind).length + 1;
      const num = `${meta.prefix}${String(seq).padStart(3, "0")}`;
      const amt = action === "credit_note" ? Number(payload.amount ?? 0) : totalAmt;
      d.salesDocs.unshift({
        id: docId,
        kind: meta.kind,
        state: meta.state,
        number: num,
        business_date: today,
        party_id: party?.id ?? "",
        party_name: party?.name ?? "Customer",
        total_qty: totalQty.toFixed(6),
        total_amount: amt.toFixed(2),
        snapshot: { total: amt.toFixed(2), notes: String(payload.notes ?? payload.reason ?? "") },
        lines,
      } as unknown as (typeof d.salesDocs)[number]);
      persistLocalSandbox();
      return { ok: true, localOnly: true, documentId: docId, number: num, reservedQty: totalQty.toFixed(2), amount: amt.toFixed(2) };
    }
  }

  // Purchases local sandbox (PO, GRN, Bill, Return, Vendor Credit)
  if (p === "/api/v1/purchases") {
    const action = String(payload.action ?? "");
    if (action === "doc_cancel") {
      const targetId = String(payload.docId ?? "");
      const doc = d.purchaseDocs.find((x) => x.id === targetId);
      if (doc) {
        doc.state = "cancelled";
        persistLocalSandbox();
        return { ok: true, localOnly: true, documentId: targetId, number: doc.number, state: "cancelled" };
      }
      return { ok: false, message: "Document not found." };
    }
    const party = d.parties.find((pt) => pt.id === payload.partyId);
    const docId = `local-p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const rawLines = Array.isArray(payload.lines)
      ? (payload.lines as { itemId: string; qty: string; rate: string; taxRate?: number }[])
      : payload.itemId && payload.qty
        ? [{ itemId: String(payload.itemId), qty: String(payload.qty), rate: String(payload.rate ?? "0"), taxRate: Number(payload.taxRate ?? 18) }]
        : [];
    let totalQty = 0;
    let totalAmt = 0;
    const lines = rawLines.map((l, idx) => {
      const it = d.items.find((x) => x.id === l.itemId);
      const qty = Number(l.qty) || 0;
      const rate = Number(l.rate) || 0;
      totalQty += qty;
      totalAmt += qty * rate * (1 + Number(l.taxRate ?? 18) / 100);
      if (it && action === "grn_receive") {
        it.owned_qty = (Number(it.owned_qty) + qty).toFixed(6);
      } else if (it && action === "return_post") {
        it.owned_qty = Math.max(0, Number(it.owned_qty) - qty).toFixed(6);
      }
      return { id: `${docId}-l${idx}`, item_id: l.itemId, name: it?.name ?? "Item", qty: qty.toFixed(6) };
    });
    const kindMap: Record<string, { kind: string; prefix: string; state: string }> = {
      po_create: { kind: "purchase_order", prefix: "SSA-PO-L", state: "confirmed" },
      grn_receive: { kind: "grn", prefix: "SSA-GRN-L", state: "posted" },
      bill_post: { kind: "purchase_bill", prefix: "SSA-BILL-L", state: "posted" },
      return_post: { kind: "purchase_return", prefix: "SSA-PR-L", state: "posted" },
      vendor_credit: { kind: "vendor_credit", prefix: "SSA-VC-L", state: "posted" },
    };
    const meta = kindMap[action];
    if (meta) {
      const seq = d.purchaseDocs.filter((x) => x.kind === meta.kind).length + 1;
      const num = `${meta.prefix}${String(seq).padStart(3, "0")}`;
      const amt = action === "bill_post" || action === "vendor_credit"
        ? Number(payload.amount ?? 0) + Number(payload.taxAmount ?? 0)
        : totalAmt;
      d.purchaseDocs.unshift({
        id: docId,
        kind: meta.kind,
        state: meta.state,
        number: num,
        business_date: today,
        party_name: party?.name ?? "Supplier",
        external_ref: String(payload.externalRef ?? payload.billNo ?? "") || null,
        total_qty: totalQty.toFixed(6),
        total_amount: amt.toFixed(2),
        snapshot: { total: amt.toFixed(2), notes: String(payload.notes ?? "") },
        lines,
      } as unknown as (typeof d.purchaseDocs)[number]);
      persistLocalSandbox();
      return { ok: true, localOnly: true, documentId: docId, number: num };
    }
  }

  // Expenses local sandbox
  if (p === "/api/v1/finance" && payload.action === "expense") {
    const seq = d.expenses.length + 1;
    const num = `SSA-EXP-L${String(seq).padStart(3, "0")}`;
    const amt = Number(payload.amount ?? 0).toFixed(2);
    d.expenses.unshift({
      id: `local-exp-${Date.now()}`,
      number: num,
      business_date: today,
      party_name: null,
      snapshot: {
        category: String(payload.category ?? "General"),
        amount: amt,
        notes: String(payload.notes ?? ""),
      },
    });
    persistLocalSandbox();
    return { ok: true, localOnly: true, number: num, amount: amt };
  }

  // Stock Transfers / Adjustments / Production / Job Work / Tools / Masters local sandbox
  if (
    p === "/api/v1/stock/movements" ||
    p === "/api/v1/stock/quick" ||
    p === "/api/v1/production" ||
    p === "/api/v1/jobwork" ||
    p === "/api/v1/tools" ||
    p === "/api/v1/counts"
  ) {
    const num = `LOCAL-${String(Date.now()).slice(-4)}`;
    if (p === "/api/v1/stock/movements" && payload.itemId) {
      const it = d.items.find((x) => x.id === payload.itemId);
      d.transfers.unshift({
        id: `local-tr-${Date.now()}`,
        number: num,
        state: "partial",
        business_date: today,
        sku: it?.sku ?? "",
        item_name: it?.name ?? "Item",
        shipped_qty: Number(payload.qty ?? 0).toFixed(6),
        received_qty: "0.000000",
        snapshot: { toLocationId: String(payload.toLocationId ?? "") },
      });
      persistLocalSandbox();
    }
    return { ok: true, localOnly: true, number: num, revision: 1 };
  }

  if (p === "/api/v1/masters/items") {
    const id = `local-item-${Date.now()}`;
    const sku = String(payload.sku ?? `SKU-${String(d.items.length + 1).padStart(3, "0")}`);
    const unit = d.units.find((u) => u.id === payload.baseUnitId) ?? d.units[0]!;
    d.items.unshift({
      id,
      sku,
      name: String(payload.name ?? "Sample Item"),
      kind: (String(payload.kind ?? "raw") as (typeof d.items)[number]["kind"]),
      base_unit_id: unit.id,
      unit_symbol: unit.symbol,
      unit_places: unit.places,
      tracking: (String(payload.tracking ?? "none") as (typeof d.items)[number]["tracking"]),
      specs: {},
      dimensions: {},
      category_id: null,
      category_name: null,
      brand_id: null,
      brand_name: null,
      hsn_sac: String(payload.hsnSac ?? ""),
      tax_rate: String(payload.taxRate ?? "18"),
      purchase_rate: Number(payload.purchaseRate ?? 0).toFixed(2),
      sales_rate: Number(payload.salesRate ?? 0).toFixed(2),
      mrp: Number(payload.mrp ?? 0).toFixed(2),
      last_cost: Number(payload.purchaseRate ?? 0).toFixed(2),
      preferred_supplier_id: null,
      supplier_name: null,
      lead_time_days: 7,
      min_order_qty: "1",
      description: String(payload.description ?? ""),
      owned_qty: "0.000000",
      carrying_value: "0.000000",
      barcode: sku,
      posted: false,
      version: "1",
    });
    persistLocalSandbox();
    return { ok: true, localOnly: true, id };
  }

  if (p === "/api/v1/masters/parties") {
    const id = `local-party-${Date.now()}`;
    d.parties.unshift({
      id,
      code: `P-${d.parties.length + 1}`,
      name: String(payload.name ?? "Sample Contact"),
      customer: Boolean(payload.customer),
      supplier: Boolean(payload.supplier),
      gst_status: String(payload.gstStatus ?? "registered"),
      gstin: String(payload.gstin ?? ""),
      phone: String(payload.phone ?? ""),
      email: String(payload.email ?? ""),
      credit_days: Number(payload.creditDays ?? 30),
      credit_limit: null,
      addresses: [],
      dues: [],
      version: "1",
    });
    persistLocalSandbox();
    return { ok: true, localOnly: true, id };
  }

  if (p === "/api/v1/team") {
    const role = (String(payload.role ?? "storekeeper") as TeamRole);
    const preset = ROLE_PRESETS[role] ?? ROLE_PRESETS.storekeeper;
    if (payload.id) {
      const idx = d.teamMembers.findIndex((m) => m.id === payload.id);
      if (idx >= 0) {
        const cur = d.teamMembers[idx]!;
        d.teamMembers[idx] = {
          ...cur,
          display_name: payload.displayName ? String(payload.displayName) : cur.display_name,
          email: payload.email !== undefined ? String(payload.email) : cur.email,
          role: payload.role ? role : cur.role,
          can_view_cost: typeof payload.canViewCost === "boolean" ? payload.canViewCost : cur.can_view_cost,
          permissions: (payload.permissions as PermissionMatrix) ?? cur.permissions,
          active: typeof payload.active === "boolean" ? payload.active : cur.active,
        };
      }
      persistLocalSandbox();
      return { ok: true, localOnly: true };
    }
    const id = `local-mem-${Date.now()}`;
    d.teamMembers.unshift({
      id,
      employee_id: null,
      display_name: String(payload.displayName ?? "Team Member"),
      email: String(payload.email ?? ""),
      role,
      permissions: (payload.permissions as PermissionMatrix) ?? preset.permissions,
      can_view_cost: typeof payload.canViewCost === "boolean" ? payload.canViewCost : preset.canViewCost,
      active: true,
    });
    persistLocalSandbox();
    return { ok: true, localOnly: true, id };
  }

  return null;
}

export function getSampleResponse(urlStr: string): Record<string, unknown> | null {
  let url: URL;
  try {
    url = new URL(urlStr, window.location.origin);
  } catch {
    return null;
  }
  const p = url.pathname;
  if (!p.startsWith("/api/v1/")) return null;

  // Never fake auth, health, staff, sync, or settings endpoints
  if (
    p.startsWith("/api/v1/auth") ||
    p.startsWith("/api/v1/health") ||
    p.startsWith("/api/v1/ready") ||
    p.startsWith("/api/v1/staff") ||
    p.startsWith("/api/v1/sync") ||
    p.startsWith("/api/v1/settings")
  ) {
    return null;
  }

  const d = ds();
  const asOf = new Date().toISOString();

  if (p === "/api/v1/meta/bootstrap") {
    return { ok: true, items: d.items, parties: d.parties, warehouses: d.warehouses, locations: d.locations, units: d.units, employees: d.employees };
  }
  if (p === "/api/v1/masters/items") {
    return { ok: true, items: d.items, groups: [], reorderRules: d.reorderRules };
  }
  if (p === "/api/v1/masters/units") {
    return { ok: true, units: d.units, conversions: [] };
  }
  if (p === "/api/v1/masters/taxonomy") {
    return { ok: true, categories: d.categories, brands: d.brands, attributes: [] };
  }
  if (p === "/api/v1/masters/locations") {
    return { ok: true, warehouses: d.warehouses, locations: d.locations };
  }
  if (p === "/api/v1/masters/parties") {
    return { ok: true, parties: d.parties };
  }
  if (p === "/api/v1/masters/price-lists") {
    return { ok: true, tiers: [], priceLists: [] };
  }
  if (p === "/api/v1/masters/employees") {
    return { ok: true, employees: d.employees };
  }
  if (p === "/api/v1/stock") {
    return { ok: true, asOf, balances: d.balances };
  }
  if (p === "/api/v1/stock/movements") {
    return { ok: true, transfers: d.transfers };
  }
  if (p === "/api/v1/purchases") {
    return { ok: true, documents: d.purchaseDocs, inspections: d.inspections };
  }
  if (p === "/api/v1/sales") {
    return {
      ok: true,
      company: {
        legal_name: "Subhlaxmi Steel & Alloys Pvt Ltd",
        trade_name: "Subhlaxmi Steel & Alloys",
        gstin: "24AABCS1429B1Z5",
        state_code: "24",
        address: "Plot 42, GIDC Vatva Industrial Estate, Ahmedabad",
        pin_code: "382445",
        phone: "+91 79 2583 4100",
        email: "sales@subhlaxmisteel.example",
        billing: {
          bankName: "HDFC Bank",
          bankBranch: "Vatva GIDC, Ahmedabad",
          bankAccountNo: "50200041928371",
          bankIfsc: "HDFC0001248",
          upiId: "subhlaxmisteel@okhdfcbank",
          invoiceTerms: "Goods once sold will not be taken back. Interest @ 18% p.a. charged on overdue bills.",
        },
      },
      documents: d.salesDocs,
    };
  }
  if (p === "/api/v1/finance") {
    return { ok: true, payments: d.payments, openAmounts: d.openAmounts, allocations: d.allocations, expenses: d.expenses };
  }
  if (p === "/api/v1/dashboard") {
    const availQty = d.balances
      .filter((b) => b.bucket === "sellable")
      .reduce((s, b) => s + Number(b.qty), 0);
    const holdQty = d.balances
      .filter((b) => b.bucket === "hold")
      .reduce((s, b) => s + Number(b.qty), 0);
    const outCount = STEEL_ITEMS.filter((it) => it.stockQty + (it.holdQty ?? 0) <= 0).length;
    const movementTrend = Array.from({ length: 14 }, (_, i) => {
      const idx = 13 - i;
      const inVal = [185000, 92000, 240000, 68000, 152000, 310000, 120000, 95000, 275000, 140000, 88000, 210000, 165000, 324000][i] ?? 100000;
      const outVal = [110000, 134000, 168000, 94000, 189000, 224000, 148000, 112000, 198000, 175000, 129000, 190000, 152000, 251812][i] ?? 95000;
      return {
        day: daysAgo(idx),
        inward_value: inVal.toFixed(2),
        outward_value: outVal.toFixed(2),
      };
    });
    return {
      ok: true,
      asOf,
      rev: "preview",
      kpis: {
        inventoryValue: d.totalStockValue.toFixed(2),
        activeStockedSkus: d.items.length,
        availableQty: availQty.toFixed(6),
        reservedQty: "1200.000000",
        holdQty: holdQty.toFixed(6),
        transitQty: "200.000000",
        vendorHeldQty: "500.000000",
        lowStockCount: Math.max(0, d.lowCount - outCount),
        outOfStockCount: outCount,
        pendingPurchaseOrders: 2,
        pendingSalesOrders: 2,
        pendingJobWork: 1,
        overdueToolReturns: 1,
      },
      recentDocuments: [...d.salesDocs.slice(0, 3), ...d.purchaseDocs.slice(0, 3)],
      movementTrend,
    };
  }
  if (p === "/api/v1/reports") {
    const rep = url.searchParams.get("report") ?? "summary";
    if (rep === "valuation") {
      return { ok: true, asOf, rev: "preview", rows: d.items.map((it) => ({ id: it.id, sku: it.sku, name: it.name, unit_symbol: it.unit_symbol, owned_qty: it.owned_qty, carrying_value: it.carrying_value, avg_cost: it.purchase_rate })) };
    }
    if (rep === "ageing") {
      return { ok: true, asOf, rev: "preview", rows: d.items.map((it) => ({ id: it.id, sku: it.sku, name: it.name, unit_symbol: it.unit_symbol, owned_qty: it.owned_qty, carrying_value: it.carrying_value, last_move_date: daysAgo(5) })) };
    }
    if (rep === "trade") {
      return { ok: true, asOf, rev: "preview", rows: [...d.salesDocs, ...d.purchaseDocs].slice(0, 12).map((doc) => ({ id: doc.id, kind: doc.kind, number: doc.number, business_date: doc.business_date, party_name: doc.party_name, line_net: doc.total_amount, doc_total: doc.total_amount })) };
    }
    if (rep === "factory") {
      return { ok: true, asOf, rev: "preview", runs: [], jobs: [], tools: [] };
    }
    if (rep === "exceptions") {
      return { ok: true, asOf, rev: "preview", audits: [], holds: [], conflicts: [] };
    }
    return { ok: true, asOf, rev: "preview", exports: [] };
  }
  if (p === "/api/v1/search") {
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const results = [
      ...d.items
        .filter((it) => !q || it.name.toLowerCase().includes(q) || it.sku.toLowerCase().includes(q))
        .slice(0, 6)
        .map((it) => ({ type: "Item", id: it.id, title: it.name, subtitle: `${it.sku} · ${Number(it.owned_qty)} ${it.unit_symbol}`, href: "/app/m01-item" })),
      ...d.parties
        .filter((pt) => !q || pt.name.toLowerCase().includes(q))
        .slice(0, 4)
        .map((pt) => ({ type: pt.customer ? "Customer" : "Vendor", id: pt.id, title: pt.name, subtitle: pt.phone, href: "/app/m08-parties" })),
    ];
    return { ok: true, results };
  }
  if (p === "/api/v1/production") {
    return {
      ok: true,
      recipes: [
        {
          id: mkId("60", 0),
          output_item: d.items[2]!.id,
          sku: d.items[2]!.sku,
          output_name: d.items[2]!.name,
          revision: 1,
          yield_qty: "1000.000000",
          activated_at: asOf,
          retired_at: null,
          ingredients: [
            { item_id: d.items[12]!.id, sku: d.items[12]!.sku, name: d.items[12]!.name, qty: "1050.000000" },
          ],
        },
      ],
      runs: [
        {
          id: mkId("61", 0),
          number: "SSA-WO-001",
          state: "in_progress",
          output_item_name: d.items[2]!.name,
          planned_qty: "1000.000000",
          actual_qty: "600.000000",
          scrap_qty: "18.000000",
          warehouse_name: d.warehouses[0]!.name,
          started_at: daysAgo(2),
        },
      ],
      materials: [
        {
          id: mkId("62", 0),
          run_id: mkId("61", 0),
          run_number: "SSA-WO-001",
          item_name: d.items[12]!.name,
          sku: d.items[12]!.sku,
          planned_qty: "1050.000000",
          issued_qty: "650.000000",
          consumed_qty: "630.000000",
        },
      ],
    };
  }
  if (p === "/api/v1/counts") {
    const countId = mkId("70", 0);
    return {
      ok: true,
      sessions: [
        {
          id: countId,
          number: "SSA-CNT-001",
          state: "open",
          blind: false,
          cutoff_rev: "120",
          started_at: daysAgo(1),
          closed_at: null,
          warehouse_name: d.warehouses[0]!.name,
        },
      ],
      lines: d.balances.slice(0, 6).map((b, i) => ({
        id: mkId("71", i),
        count_id: countId,
        key_id: b.key_id,
        location_id: b.location_id,
        expected_qty: b.qty,
        observed_qty: i === 0 ? String(Number(b.qty) - 5) : i === 1 ? b.qty : null,
        variance_qty: i === 0 ? "-5.000000" : i === 1 ? "0.000000" : null,
        sku: b.sku,
        item_name: b.name,
        location_code: b.location_code,
      })),
    };
  }
  if (p === "/api/v1/jobwork") {
    const sup = d.parties.find((pt) => pt.supplier) ?? d.parties[0]!;
    const item = d.items[0]!;
    return {
      ok: true,
      orders: [
        {
          doc_id: mkId("72", 0),
          processor_party_id: sup.id,
          processor_name: sup.name,
          operation_name: "Bright Bar Grinding & Annealing",
          expected_return_on: daysAgo(-4),
          conversion_ratio: "0.960000",
          processing_rate: "18.00",
          closed_at: null,
          number: "SSA-JW-001",
          business_date: daysAgo(3),
          state: "partial",
          outward_line_id: mkId("73", 0),
          item_id: item.id,
          item_name: item.name,
          sent_qty: "1200.000000",
          accounted_qty: "700.000000",
          processed_eq: "670.000000",
          scrap_qty: "20.000000",
          loss_qty: "10.000000",
          pending_qty: "500.000000",
        },
      ],
    };
  }
  if (p === "/api/v1/tools") {
    const emp = d.employees[0]!;
    const asset1 = {
      key_id: mkId("74", 0),
      tag: "SSA-CAL-01",
      condition: "checked_out",
      next_service: daysAgo(-30),
      retired_at: null,
      serial_code: "MIT-DIG-2026-01",
      sku: "TOOL-CAL-300",
      item_name: "Mitutoyo Digital Vernier Caliper 300mm",
      holder_name: emp.name,
      active_issue_doc: "SSA-TI-001",
      due_on: daysAgo(-2),
    };
    const asset2 = {
      key_id: mkId("74", 1),
      tag: "SSA-MIC-02",
      condition: "good",
      next_service: daysAgo(-60),
      retired_at: null,
      serial_code: "MIT-MIC-2026-02",
      sku: "TOOL-MIC-100",
      item_name: "Outside Micrometer 75–100mm",
      holder_name: null,
      active_issue_doc: null,
      due_on: null,
    };
    return {
      ok: true,
      assets: [asset1, asset2],
      checkouts: [
        {
          issue_doc: "SSA-TI-001",
          key_id: asset1.key_id,
          tag: asset1.tag,
          employee_name: emp.name,
          due_on: daysAgo(-2),
          return_doc: null,
        },
      ],
      services: [
        {
          id: mkId("75", 0),
          tag: asset2.tag,
          service_type: "calibration",
          result: "pass",
          cost: "1800.00",
          vendor_name: "Gujarat Metrology Lab",
          next_service_on: daysAgo(-60),
          notes: "NABL certificate verified",
          performed_at: daysAgo(15),
        },
      ],
    };
  }
  if (p === "/api/v1/trace") {
    const q = (url.searchParams.get("code") ?? "").trim().toLowerCase();
    const keys = d.items
      .filter((it) => it.tracking !== "none")
      .filter((it) => !q || it.sku.toLowerCase().includes(q) || `${it.sku}-ht01`.includes(q))
      .slice(0, 12)
      .map((it, i) => ({
        id: mkId("76", i),
        mode: it.tracking,
        code: `${it.sku}-HT01`,
        expires_on: null,
        blocked: i === 2,
        sku: it.sku,
        item_name: it.name,
        total_qty: it.owned_qty,
      }));
    const recalls = keys[2]
      ? [
          {
            id: mkId("77", 0),
            action: "hold",
            reason: "Awaiting Ultrasonic Test (UT) certificate",
            created_at: daysAgo(2),
            code: keys[2].code,
            sku: keys[2].sku,
            item_name: keys[2].item_name,
          },
        ]
      : [];
    return { ok: true, keys, recalls };
  }
  if (p === "/api/v1/replenishment") {
    const shortages = d.items
      .map((it) => {
        const rule = d.reorderRules.find((r) => r.item_id === it.id);
        if (!rule) return null;
        const avail = Number(it.owned_qty);
        const level = Number(rule.reorder_level);
        if (avail > level) return null;
        return {
          id: rule.id,
          item_id: it.id,
          sku: it.sku,
          item_name: it.name,
          unit_symbol: it.unit_symbol,
          warehouse_id: rule.warehouse_id,
          warehouse_name: rule.warehouse_name,
          reorder_level: rule.reorder_level,
          target_level: rule.target_level,
          available_qty: it.owned_qty,
          suggested_qty: Math.max(Number(rule.target_level) - avail, 0).toFixed(6),
          supplier_id: it.preferred_supplier_id,
          supplier_name: it.supplier_name,
          unit_rate: it.purchase_rate,
        };
      })
      .filter(Boolean);
    return { ok: true, shortages };
  }
  if (p === "/api/v1/team") {
    return { ok: true, members: d.teamMembers, activity: d.teamActivity };
  }
  if (p === "/api/v1/stock/ledger") {
    const ledger = d.items.slice(0, 12).map((it, i) => {
      const isIn = i % 2 === 0;
      const qty = isIn ? 250 : -80;
      return {
        rev: String(120 - i),
        leg: 1,
        delta: qty.toFixed(6),
        value_delta: (qty * Number(it.purchase_rate)).toFixed(6),
        item_id: it.id,
        sku: it.sku,
        item_name: it.name,
        unit_symbol: it.unit_symbol,
        tracking_code: it.tracking === "lot" ? `${it.sku}-HT01` : "",
        location_code: d.locations[0]!.code,
        bucket: "sellable",
        doc_id: mkId("30", i % 4),
        doc_kind: isIn ? "grn" : "dispatch",
        doc_number: isIn ? `SSA-GRN-00${i + 1}` : `SSA-CH-00${i + 1}`,
        business_date: daysAgo(i),
        reason: isIn ? "Supplier receipt" : "Customer dispatch",
        occurred_at: daysAgo(i),
      };
    });
    return { ok: true, asOf, ledger };
  }
  return null;
}

export function installSampleFetchInterceptor(onBlockedWrite: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();

    if (isSampleModeEnabled()) {
      if (method === "GET") {
        const mock = getSampleResponse(url);
        if (mock) {
          return new Response(JSON.stringify(mock), {
            status: 200,
            headers: { "Content-Type": "application/json", "X-Sample-Preview": "1" },
          });
        }
      } else if (
        url.includes("/api/v1/") &&
        !url.includes("/api/v1/auth") &&
        !url.includes("/api/v1/settings/sample-data")
      ) {
        if (method === "POST" || method === "PATCH") {
          const bodyText = typeof init?.body === "string" ? init.body : undefined;
          const localRes = handleSamplePost(url, bodyText);
          if (localRes) {
            return new Response(JSON.stringify(localRes), {
              status: method === "POST" ? 201 : 200,
              headers: { "Content-Type": "application/json", "X-Sample-Preview": "1" },
            });
          }
        }
        onBlockedWrite();
        return new Response(
          JSON.stringify({
            ok: false,
            message: "Sample preview is ON (local only). Turn Sample OFF to save real data to the database.",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        );
      }
    }
    return nativeFetch(input, init);
  };
  return () => {
    window.fetch = nativeFetch;
  };
}
