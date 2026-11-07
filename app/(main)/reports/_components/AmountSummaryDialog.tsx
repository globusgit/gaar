"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type AmountRefType =
  | "tender"
  | "work-order"
  | "payment"
  | "receivable"
  | "fund-request";

export interface AmountRef {
  type: AmountRefType;
  ref: string;
}

interface RelatedRow {
  label: string;
  count: number;
  total: number;
  done: number;
  pending: number;
  doneLabel: string;
}

interface FeeRow {
  label: string;
  amount: number;
  status: string;
}

// One money movement (a payment made / an amount received)
interface TxnRow {
  id: string;
  date: string | null;
  amount: number;
  mode: string;
  party: string;
  note: string;
  chequeStatus: string;
}

interface PaymentRecord {
  id: string;
  requestNo: string;
  description: string;
  paymentType: string;
  status: string;
  paymentTo: string;
  requestAmount: number;
  paidAmount: number;
  balanceAmount: number;
  requestedDate: string | null;
  dueDate: string | null;
  paidDate: string | null;
  timesPaid: number;
  transactions: TxnRow[];
}

interface ReceivableRecord {
  id: string;
  type: string;
  description: string;
  status: string;
  paymentFrom: string;
  invoiceNo: string;
  receivableAmount: number;
  receivedAmount: number;
  balanceReceivableAmount: number;
  receivedDate: string | null;
  dueDate: string | null;
  timesReceived: number;
  transactions: TxnRow[];
}

// "Payments" tab data
interface PaymentsTab {
  count: number;
  total: number;
  paid: number;
  pending: number;
  partialCount: number;
  partialPaid: number;
  partialBalance: number;
  timesPaid?: number;
  records?: PaymentRecord[];
}

// "Receivables" tab data
interface ReceivablesTab {
  count: number;
  total: number;
  received: number;
  receivable: number;
  timesReceived?: number;
  records?: ReceivableRecord[];
}

type DialogView = "summary" | "payments" | "receivables";

const EMPTY_PAYMENTS: PaymentsTab = {
  count: 0, total: 0, paid: 0, pending: 0, partialCount: 0, partialPaid: 0, partialBalance: 0,
};
const EMPTY_RECEIVABLES: ReceivablesTab = { count: 0, total: 0, received: 0, receivable: 0 };

interface SummaryResponse {
  refLabel: string;
  title: string;
  status: string;
  totalValue: number;
  pendingAmount: number;
  receivedAmount: number;
  receivedLabel: string;
  pendingLabel: string;
  fees?: FeeRow[];
  related: RelatedRow[];
  paymentsTab?: PaymentsTab;
  receivablesTab?: ReceivablesTab;
}

function fmt(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

// Small "label / value" cell used inside record blocks
function Info({ label, value, className = "" }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase text-slate-400">{label}</p>
      <p className={`break-words text-sm font-semibold text-slate-700 ${className}`}>{value || "-"}</p>
    </div>
  );
}

// Every payment made / amount received against one record
function TxnTable({
  rows,
  partyLabel,
  emptyLabel,
}: {
  rows: TxnRow[];
  partyLabel: string;
  emptyLabel: string;
}) {
  if (rows.length === 0) {
    return <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">{emptyLabel}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-xs">
        <thead className="bg-slate-100 text-left text-slate-600">
          <tr>
            <th className="px-3 py-2 font-semibold">#</th>
            <th className="px-3 py-2 font-semibold">Date</th>
            <th className="px-3 py-2 font-semibold">Amount</th>
            <th className="px-3 py-2 font-semibold">Mode</th>
            <th className="px-3 py-2 font-semibold">{partyLabel}</th>
            <th className="px-3 py-2 font-semibold">Note</th>
            <th className="px-3 py-2 font-semibold">Cheque</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, i) => (
            <tr key={t.id} className="border-t border-slate-100">
              <td className="px-3 py-2 text-slate-500">{i + 1}</td>
              <td className="whitespace-nowrap px-3 py-2">{fmtDate(t.date)}</td>
              <td className="whitespace-nowrap px-3 py-2 font-semibold text-slate-800">{fmt(t.amount)}</td>
              <td className="px-3 py-2">{t.mode || "-"}</td>
              <td className="px-3 py-2">{t.party || "-"}</td>
              <td className="px-3 py-2 text-slate-600">{t.note || "-"}</td>
              <td className="px-3 py-2">
                {t.chequeStatus ? (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      t.chequeStatus === "Cleared" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {t.chequeStatus}
                  </span>
                ) : (
                  "-"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface Props {
  target: AmountRef | null;
  onClose: () => void;
}

export default function AmountSummaryDialog({ target, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState<SummaryResponse | null>(null);
  // Which card is showing: the main summary, or the Payments / Receivables card
  const [view, setView] = useState<DialogView>("summary");

  useEffect(() => {
    if (!target) return;
    const ctrl = new AbortController();
    setView("summary");
    setLoading(true);
    setError("");
    setInfo(null);
    (async () => {
      try {
        const params = new URLSearchParams({ type: target.type, ref: target.ref });
        const res = await fetch(`/api/reports/amount-summary?${params.toString()}`, {
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error("Failed");
        setInfo(await res.json());
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") setError("Unable to load amount details.");
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    })();
    return () => ctrl.abort();
  }, [target]);

  const payments = info?.paymentsTab ?? EMPTY_PAYMENTS;
  const receivables = info?.receivablesTab ?? EMPTY_RECEIVABLES;
  const paymentRecords = payments.records ?? [];
  const receivableRecords = receivables.records ?? [];
  const refText = `${info?.refLabel || "Amount Details"}${
    target?.type !== "receivable" && target?.ref ? `: ${target.ref}` : ""
  }`;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex min-h-[85vh] w-[98vw] max-h-[95vh] flex-col overflow-y-auto p-8 sm:max-w-[1500px]">
        {/* ───────────── Payments card ───────────── */}
        {view === "payments" && info ? (
          <div className="flex flex-1 flex-col gap-6">
            <DialogHeader>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setView("summary")}
                className="mb-2 w-fit gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <DialogTitle className="text-2xl font-bold text-cyan-900">Payments</DialogTitle>
              <DialogDescription className="line-clamp-3 text-sm">
                {refText}
                {info.title ? ` • ${info.title}` : ""}
                {` • ${payments.count} record(s)`}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-cyan-100 p-6">
                <p className="text-sm font-medium text-slate-500">Total</p>
                <p className="mt-2 text-3xl font-bold text-cyan-800 break-words">{fmt(payments.total)}</p>
              </div>
              <div className="rounded-xl border border-green-200 bg-green-50 p-6">
                <p className="text-sm font-medium text-slate-500">Paid</p>
                <p className="mt-2 text-3xl font-bold text-green-700 break-words">{fmt(payments.paid)}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
                <p className="text-sm font-medium text-slate-500">Pending</p>
                <p className="mt-2 text-3xl font-bold text-amber-700 break-words">{fmt(payments.pending)}</p>
              </div>
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-6">
                <p className="text-sm font-medium text-slate-500">Partial Payments</p>
                <p className="mt-2 text-3xl font-bold text-violet-700 break-words">{payments.partialCount}</p>
                <p className="mt-2 text-xs text-slate-500">
                  Paid so far: <span className="font-semibold text-slate-700">{fmt(payments.partialPaid)}</span>
                </p>
                <p className="text-xs text-slate-500">
                  Remaining: <span className="font-semibold text-slate-700">{fmt(payments.partialBalance)}</span>
                </p>
              </div>
            </div>

            {/* Payment records: every payment record and every time a payment was made */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-semibold text-slate-800">Payment records</p>
                <div className="flex flex-wrap gap-2 text-xs font-medium">
                  <span className="rounded-full bg-cyan-100 px-3 py-1 text-cyan-800">
                    {paymentRecords.length} record(s)
                  </span>
                  <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">
                    Payments made {payments.timesPaid ?? 0} time(s)
                  </span>
                </div>
              </div>

              {paymentRecords.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                  No payment records found.
                </p>
              ) : (
                paymentRecords.map((rec, idx) => (
                  <div key={rec.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-cyan-900">
                          {idx + 1}. {rec.requestNo || "No request no."}
                          {rec.paymentType ? ` • ${rec.paymentType}` : ""}
                        </p>
                        <p className="line-clamp-2 text-sm text-slate-600">{rec.description || "-"}</p>
                      </div>
                      <div className="flex gap-2 text-xs font-medium">
                        {rec.status && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{rec.status}</span>
                        )}
                        <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">
                          Paid {rec.timesPaid} time(s)
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                      <Info label="Requested" value={fmt(rec.requestAmount)} />
                      <Info label="Paid" value={fmt(rec.paidAmount)} className="text-green-700" />
                      <Info label="Balance" value={fmt(rec.balanceAmount)} className="text-amber-700" />
                      <Info label="Paid To" value={rec.paymentTo} />
                      <Info label="Requested Date" value={fmtDate(rec.requestedDate)} />
                      <Info label="Due Date" value={fmtDate(rec.dueDate)} />
                      <Info label="Paid Date" value={fmtDate(rec.paidDate)} />
                      <Info label="Times Paid" value={rec.timesPaid} />
                    </div>

                    <TxnTable
                      rows={rec.transactions}
                      partyLabel="Paid To"
                      emptyLabel="No payments have been made against this record yet."
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        ) : view === "receivables" && info ? (
          /* ───────────── Receivables card ───────────── */
          <div className="flex flex-1 flex-col gap-6">
            <DialogHeader>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setView("summary")}
                className="mb-2 w-fit gap-1.5"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <DialogTitle className="text-2xl font-bold text-cyan-900">Receivables</DialogTitle>
              <DialogDescription className="line-clamp-3 text-sm">
                {refText}
                {info.title ? ` • ${info.title}` : ""}
                {` • ${receivables.count} record(s)`}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-cyan-100 p-6">
                <p className="text-sm font-medium text-slate-500">Total</p>
                <p className="mt-2 text-3xl font-bold text-cyan-800 break-words">{fmt(receivables.total)}</p>
              </div>
              <div className="rounded-xl border border-green-200 bg-green-50 p-6">
                <p className="text-sm font-medium text-slate-500">Received</p>
                <p className="mt-2 text-3xl font-bold text-green-700 break-words">{fmt(receivables.received)}</p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
                <p className="text-sm font-medium text-slate-500">Receivable</p>
                <p className="mt-2 text-3xl font-bold text-amber-700 break-words">{fmt(receivables.receivable)}</p>
              </div>
            </div>

            {/* Receivable records: every receivable record and every time an amount was received */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-semibold text-slate-800">Receivable records</p>
                <div className="flex flex-wrap gap-2 text-xs font-medium">
                  <span className="rounded-full bg-cyan-100 px-3 py-1 text-cyan-800">
                    {receivableRecords.length} record(s)
                  </span>
                  <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">
                    Received {receivables.timesReceived ?? 0} time(s)
                  </span>
                </div>
              </div>

              {receivableRecords.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                  No receivable records found.
                </p>
              ) : (
                receivableRecords.map((rec, idx) => (
                  <div key={rec.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-cyan-900">
                          {idx + 1}. {rec.type || "Receivable"}
                          {rec.invoiceNo ? ` • Invoice ${rec.invoiceNo}` : ""}
                        </p>
                        <p className="line-clamp-2 text-sm text-slate-600">{rec.description || "-"}</p>
                      </div>
                      <div className="flex gap-2 text-xs font-medium">
                        {rec.status && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">{rec.status}</span>
                        )}
                        <span className="rounded-full bg-green-100 px-3 py-1 text-green-800">
                          Received {rec.timesReceived} time(s)
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                      <Info label="Receivable" value={fmt(rec.receivableAmount)} />
                      <Info label="Received" value={fmt(rec.receivedAmount)} className="text-green-700" />
                      <Info label="Balance" value={fmt(rec.balanceReceivableAmount)} className="text-amber-700" />
                      <Info label="Received From" value={rec.paymentFrom} />
                      <Info label="Due Date" value={fmtDate(rec.dueDate)} />
                      <Info label="Received Date" value={fmtDate(rec.receivedDate)} />
                      <Info label="Times Received" value={rec.timesReceived} />
                    </div>

                    <TxnTable
                      rows={rec.transactions}
                      partyLabel="Received From"
                      emptyLabel="No amount has been received against this record yet."
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* ───────────── Main summary card ───────────── */
          <>
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-cyan-900">
                {info?.refLabel || "Amount Details"}
                {target?.type !== "receivable" && target?.ref ? `: ${target.ref}` : ""}
              </DialogTitle>
              <DialogDescription className="line-clamp-3 text-sm">
                {info?.title || "Amount summary"}
                {info?.status ? ` • ${info.status}` : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                </div>
              ) : error ? (
                <p className="py-6 text-center text-sm text-red-600">{error}</p>
              ) : info ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-cyan-200 bg-gradient-to-br from-cyan-50 to-cyan-100 p-5">
                      <p className="text-sm font-medium text-slate-500">Total Value</p>
                      <p className="mt-1 text-2xl font-bold text-cyan-800 break-words">{fmt(info.totalValue)}</p>
                    </div>
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                      <p className="text-sm font-medium text-slate-500">{info.pendingLabel}</p>
                      <p className="mt-1 text-2xl font-bold text-amber-700 break-words">{fmt(info.pendingAmount)}</p>
                    </div>
                    <div className="rounded-xl border border-green-200 bg-green-50 p-5">
                      <p className="text-sm font-medium text-slate-500">{info.receivedLabel}</p>
                      <p className="mt-1 text-2xl font-bold text-green-700 break-words">{fmt(info.receivedAmount)}</p>
                    </div>
                  </div>

                  {info.fees && info.fees.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-slate-700">Deposits &amp; Fees</p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {info.fees.map((f) => (
                          <div key={f.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <p className="text-xs font-medium uppercase text-slate-500">{f.label}</p>
                            <p className="mt-1 text-lg font-bold text-slate-800">{fmt(f.amount)}</p>
                            {f.status && (
                              <span className="mt-2 inline-block rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-medium text-cyan-800">
                                {f.status}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {info.related?.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-slate-700">Linked records</p>
                      {info.related.map((r) => (
                        <div key={r.label} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                          <div className="mb-2 flex justify-between font-semibold text-slate-700">
                            <span>{r.label}</span>
                            <span>{r.count} record(s)</span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-slate-600">
                            <div>
                              <p className="text-[11px] uppercase text-slate-400">Total</p>
                              <p className="text-base font-semibold">{fmt(r.total)}</p>
                            </div>
                            <div>
                              <p className="text-[11px] uppercase text-slate-400">{r.doneLabel}</p>
                              <p className="text-base font-semibold text-green-700">{fmt(r.done)}</p>
                            </div>
                            <div>
                              <p className="text-[11px] uppercase text-slate-400">Pending</p>
                              <p className="text-base font-semibold text-amber-700">{fmt(r.pending)}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Bottom tabs: open the Payments / Receivables cards */}
            {info && !loading && !error && (
              <div className="mt-auto flex gap-2 border-t pt-4" role="tablist" aria-label="Payments and receivables">
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => setView("payments")}
                  className="flex-1 rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  Payments
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={false}
                  onClick={() => setView("receivables")}
                  className="flex-1 rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-semibold text-cyan-800 transition hover:bg-cyan-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
                >
                  Receivables
                </button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}