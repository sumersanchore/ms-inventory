/**
 * Computes fiscal start year for a YYYY-MM-DD business date.
 * India pilot default starts in April (month 4), matching SQL:
 * extract(year FROM day - interval '3 months')::int
 */
export function getFiscalStartYear(businessDate: string, fiscalStartMonth = 4): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(businessDate);
  if (!match) {
    throw new Error(`Invalid ISO business date: ${businessDate}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (fiscalStartMonth < 1 || fiscalStartMonth > 12) {
    throw new Error(`Invalid fiscal start month: ${fiscalStartMonth}`);
  }
  return month >= fiscalStartMonth ? year : year - 1;
}
