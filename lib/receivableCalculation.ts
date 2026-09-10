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
export function manualReceivableAmount(values: Values) {
  return money(Number(values.enteredReceivableAmount ?? values.receivableAmount ?? 0));
}
export function amountsChanged(update: Values, existing: Values) {
  const enteredChanged = update.enteredReceivableAmount !== undefined
    && Number(update.enteredReceivableAmount) !== manualReceivableAmount(existing);
  const legacyAmountChanged = update.enteredReceivableAmount === undefined
    && update.receivableAmount !== undefined && Number(update.receivableAmount) !== Number(existing.receivableAmount || 0);
  // Repair totals saved by the old penalty calculation on the next save.
  const grossAmount = manualReceivableAmount(existing);
  const reducedTotal = existing.enteredReceivableAmount != null
    && money(Number(existing.receivableAmount || 0)) !== grossAmount;
  const reducedBalance = Number(existing.penaltyDeduction || 0) > 0
    && money(Number(existing.balanceReceivableAmount || 0)) !== money(grossAmount - Number(existing.receivedAmount || 0));
  return enteredChanged || legacyAmountChanged || reducedTotal || reducedBalance;
}
export function financialUpdate(update: Values, existing?: Values) {
  if (existing && !amountsChanged(update, existing)) return {};
  const legacyAmountChanged = update.receivableAmount !== undefined && (!existing || Number(update.receivableAmount) !== Number(existing.receivableAmount));
  const entered = update.enteredReceivableAmount ?? (legacyAmountChanged ? update.receivableAmount : existing?.enteredReceivableAmount ?? existing?.receivableAmount);
  const penalty = update.penaltyDeduction ?? existing?.penaltyDeduction ?? 0;
  if (!validMoney(entered) || !validMoney(penalty)) throw new Error("Enter non-negative amounts with at most two decimal places.");
  const enteredReceivableAmount = money(Number(entered));
  if (enteredReceivableAmount <= 0) throw new Error("Entered receivable amount must be greater than zero.");
  // All deduction fields are informational; only receipts reduce the balance.
  const receivableAmount = enteredReceivableAmount;
  const receivedAmount = Number(existing?.receivedAmount || 0);
  const balanceReceivableAmount = (Math.round(receivableAmount * 100) - Math.round(receivedAmount * 100)) / 100;
  if (balanceReceivableAmount < 0) throw new Error("Received amount cannot exceed Receivable Amount.");
  return { enteredReceivableAmount, receivableAmount, balanceReceivableAmount,
    status: balanceReceivableAmount === 0 ? "Received" : receivedAmount > 0 ? "Partially Received" : "Pending" };
}
