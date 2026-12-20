import {
  InvDecimal,
  assertMaxScale,
  formatFixed,
  parseFiniteDecimal,
  roundCost6,
  type DecimalValue,
} from "./decimal";

export interface StockValuationState {
  owned: string;
  carrying: string;
}

export interface ValuationStepResult {
  signedQuantity: string;
  signedValue: string;
  nextOwned: string;
  nextCarrying: string;
  unitAverageAfter: string;
}

/**
 * Computes moving weighted average valuation deltas matching inv.quick_v1 and
 * the Phase 01+ inventory journal rules (6 decimal places, exact residual on final issue).
 */
export function computeReceiptValuation(
  current: StockValuationState,
  quantityRaw: string,
  unitCostRaw: string,
): ValuationStepResult {
  const oldOwned = parseFiniteDecimal(current.owned);
  const oldCarrying = parseFiniteDecimal(current.carrying);
  const qty = parseFiniteDecimal(quantityRaw);
  const unitCost = parseFiniteDecimal(unitCostRaw);

  assertMaxScale(qty, 6, "Receipt quantity");
  assertMaxScale(unitCost, 6, "Receipt unit cost");

  if (qty.lte(0) || unitCost.lt(0)) {
    throw new Error("Receipt requires positive quantity and non-negative unit cost");
  }

  const valueDelta = roundCost6(unitCost.mul(qty));
  const nextOwned = oldOwned.plus(qty);
  const nextCarrying = oldCarrying.plus(valueDelta);
  const unitAverageAfter = nextOwned.gt(0)
    ? roundCost6(nextCarrying.div(nextOwned))
    : new InvDecimal(0);

  return {
    signedQuantity: formatFixed(qty, 6),
    signedValue: formatFixed(valueDelta, 6),
    nextOwned: formatFixed(nextOwned, 6),
    nextCarrying: formatFixed(nextCarrying, 6),
    unitAverageAfter: formatFixed(unitAverageAfter, 6),
  };
}

export function computeIssueValuation(
  current: StockValuationState,
  quantityRaw: string,
): ValuationStepResult {
  const oldOwned = parseFiniteDecimal(current.owned);
  const oldCarrying = parseFiniteDecimal(current.carrying);
  const qty = parseFiniteDecimal(quantityRaw);

  assertMaxScale(qty, 6, "Issue quantity");

  if (qty.lte(0)) {
    throw new Error("Issue quantity must be greater than zero");
  }
  if (qty.gt(oldOwned)) {
    throw new Error("Cannot issue more than owned quantity");
  }

  const valueRemoved: DecimalValue = qty.eq(oldOwned)
    ? oldCarrying
    : roundCost6(oldCarrying.mul(qty).div(oldOwned));

  const nextOwned = oldOwned.minus(qty);
  const nextCarrying = oldCarrying.minus(valueRemoved);
  const unitAverageAfter = nextOwned.gt(0)
    ? roundCost6(nextCarrying.div(nextOwned))
    : new InvDecimal(0);

  return {
    signedQuantity: formatFixed(qty.neg(), 6),
    signedValue: formatFixed(valueRemoved.neg(), 6),
    nextOwned: formatFixed(nextOwned, 6),
    nextCarrying: formatFixed(nextCarrying, 6),
    unitAverageAfter: formatFixed(unitAverageAfter, 6),
  };
}
