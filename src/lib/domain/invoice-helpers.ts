import type { InvoiceDocView } from "@/components/sales/invoice-print-view";

/**
 * Pure smart helpers inspired by practical Indian GST billing workflows:
 * - Last billed rate for same customer + item
 * - Earlier unpaid balance for selected customer
 * - Clean WhatsApp / copy share message (sanitized phone, safe URL)
 */

export interface LastRateHit {
  rate: number;
  date: string;
  invoiceNumber: string;
}

export function findLastBilledRate(
  docs: InvoiceDocView[],
  partyId: string,
  itemSkuOrName: { sku?: string | undefined; name?: string | undefined },
): LastRateHit | null {
  if (!partyId || (!itemSkuOrName.sku && !itemSkuOrName.name)) return null;
  const targetSku = itemSkuOrName.sku?.trim().toLowerCase() ?? "";
  const targetName = itemSkuOrName.name?.trim().toLowerCase() ?? "";

  let best: LastRateHit | null = null;
  for (const d of docs) {
    if (d.kind !== "sell_now" && d.kind !== "invoice") continue;
    if (d.party_id !== partyId) continue;
    if (d.state === "cancelled" || d.state === "reversed") continue;
    if (best && d.business_date < best.date) continue;

    const line = (d.lines ?? []).find((l) => {
      if (!(Number(l.rate) > 0)) return false;
      const sku = l.sku?.trim().toLowerCase() ?? "";
      const name = l.item_name?.trim().toLowerCase() ?? "";
      return (targetSku && sku === targetSku) || (targetName && name === targetName);
    });
    if (line) {
      best = {
        rate: Number(line.rate),
        date: d.business_date,
        invoiceNumber: d.number,
      };
    }
  }
  return best;
}

export interface CustomerDueSummary {
  earlierDue: number;
  unpaidCount: number;
  overdueCount: number;
}

export function computeCustomerEarlierDue(
  docs: InvoiceDocView[],
  partyId: string,
  excludeDocId?: string,
): CustomerDueSummary {
  if (!partyId) return { earlierDue: 0, unpaidCount: 0, overdueCount: 0 };
  let earlierDue = 0;
  let unpaidCount = 0;
  let overdueCount = 0;
  for (const d of docs) {
    if (d.id === excludeDocId) continue;
    if (d.kind !== "sell_now" && d.kind !== "invoice") continue;
    if (d.party_id !== partyId) continue;
    const bal = Number(d.balance_due ?? 0);
    if (bal > 0.005) {
      earlierDue += bal;
      unpaidCount += 1;
      if (d.payment_status === "overdue") overdueCount += 1;
    }
  }
  return {
    earlierDue: Math.round(earlierDue * 100) / 100,
    unpaidCount,
    overdueCount,
  };
}

function fmtInrSimple(val: number): string {
  const n = Number.isFinite(val) ? val : 0;
  const sign = n < 0 ? "-" : "";
  const formatted = new Intl.NumberFormat("en-IN", {
    style: "decimal",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(n));
  return `${sign}₹${formatted}`;
}

export function sanitizeWhatsAppPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return String(phone).replace(/\D/g, "");
}

export function buildInvoiceShareMessage(
  doc: InvoiceDocView,
  businessName: string,
  earlierDue = 0,
): string {
  const total = Number(doc.snapshot?.total ?? doc.open_amount ?? 0);
  const paid = Number(doc.paid_amount ?? 0);
  const balance = Math.max(0, Number(doc.balance_due ?? 0));
  const dueDate = doc.due_on || doc.snapshot?.dueOn || "";

  let paymentLine = "";
  if (balance <= 0.005) {
    paymentLine = `Paid: ${fmtInrSimple(paid)} (FULLY PAID)`;
  } else if (paid > 0.005) {
    paymentLine = `Paid: ${fmtInrSimple(paid)} | *Balance due: ${fmtInrSimple(balance)}*`;
  } else {
    paymentLine = `*Amount due: ${fmtInrSimple(balance)}*`;
  }

  return [
    businessName ? `*${businessName}*` : "",
    doc.party_name ? `Customer: ${doc.party_name}` : "",
    `Invoice: *${doc.number}*`,
    `Date: ${doc.business_date}${dueDate ? ` | Due: ${dueDate}` : ""}`,
    `Total: ${fmtInrSimple(total)}`,
    paymentLine,
    earlierDue > 0.005
      ? `*Total due across bills: ${fmtInrSimple(balance + earlierDue)}* (this bill + ${fmtInrSimple(earlierDue)} earlier)`
      : "",
    `Status: ${(doc.payment_status ?? "posted").toUpperCase()}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function whatsAppShareUrl(phone: string | null | undefined, message: string): string {
  const clean = sanitizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return clean
    ? `https://api.whatsapp.com/send?phone=${clean}&text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}
