"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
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
}

function fmt(n: number) {
  return `₹${Number(n || 0).toLocaleString("en-IN")}`;
}

interface Props {
  target: AmountRef | null;
  onClose: () => void;
}

export default function AmountSummaryDialog({ target, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState<SummaryResponse | null>(null);

  useEffect(() => {
    if (!target) return;
    const ctrl = new AbortController();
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

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] max-h-[90vh] overflow-y-auto p-6 sm:max-w-3xl">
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
      </DialogContent>
    </Dialog>
  );
} 
