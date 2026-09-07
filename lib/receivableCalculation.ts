export const amountFields = ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"] as const;
type Values = Record<string, unknown>;
export const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export function hasBreakdown(values: Values) {
  return amountFields.some(field => values[field] !== undefined && values[field] !== null);
}
export function validMoney(value: unknown) {
  if (typeof value !== "number" && typeof value !== "string") return false;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && Number.isSafeInteger(Math.round(number * 100))
    && Math.abs(number * 100 - Math.round(number * 100)) < 0.000001;
}
export function netReceivable(values: Values) {
  if (!hasBreakdown(values)) return money(Number(values.receivableAmount || 0));
  return (Math.round(Number(values.baseAmount || 0) * 100) + Math.round(Number(values.gstAmount || 0) * 100)
    - amountFields.slice(2).reduce((sum, field) => sum + Math.round(Number(values[field] || 0) * 100), 0)) / 100;
}
export function amountsChanged(update: Values, existing: Values) {
  return [...amountFields, "receivableAmount"].some(field =>
    update[field] !== undefined && Number(update[field] || 0) !== Number(existing[field] || 0));
}
export function financialUpdate(update: Values, existing?: Values) {
  // Full-form submissions also include unchanged amounts; preserve legacy totals on metadata-only edits.
  if (existing && !amountsChanged(update, existing)) return {};
  const values = { ...existing, ...update };
  for (const field of hasBreakdown(values) ? amountFields : ["receivableAmount"]) {
    if (values[field] !== undefined && !validMoney(values[field])) throw new Error("Enter non-negative amounts with at most two decimal places.");
  }
  const receivableAmount = netReceivable(values);
  const receivedAmount = Number(existing?.receivedAmount || 0);
  if (!Number.isFinite(receivableAmount) || receivableAmount <= 0) throw new Error("Net receivable must be greater than zero. Check base amount, GST and deductions.");
  if (receivableAmount < receivedAmount) throw new Error("Net receivable cannot be less than the amount already received.");
  const balanceReceivableAmount = money(receivableAmount - receivedAmount);
  return { receivableAmount, balanceReceivableAmount,
    status: balanceReceivableAmount === 0 ? "Received" : receivedAmount > 0 ? "Partially Received" : "Pending" };
}
