"use client";
import { useEffect, useState } from "react";
import PageBack from "@/app/_components/PageBack";
type Company = { orgId: string; orgName: string };
type Row = { orgId: string; name: string; receivable: number; received: number; outstanding: number; overdue: number };
type Data = { companies: Company[]; summary: Row[]; overdue: { _id: string; orgId: string; paymentFrom: string; invoiceNo?: string; dueDate: string; balanceReceivableAmount: number }[]; updatedAt: string };
const amount = (n: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(n);
export default function DirectorDashboard() {
  const [data, setData] = useState<Data | null>(null);
  const [company, setCompany] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => { const controller = new AbortController(); setLoading(true); setError(""); setData(null);
    fetch(`/api/director-dashboard${company ? `?orgId=${encodeURIComponent(company)}` : ""}`, { cache: "no-store", signal: controller.signal }).then(async res => { const result = await res.json(); if (!res.ok) throw new Error(result.message || "Unable to load dashboard"); setData(result); }).catch(err => { if (!controller.signal.aborted) setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [company, refresh]);
  const total = (key: "receivable" | "received" | "outstanding" | "overdue") => data?.summary.reduce((sum, row) => sum + row[key], 0) || 0;
  return <main className="space-y-6 p-4 md:p-8">
    <header className="sticky top-0 z-30 rounded-2xl bg-cyan-950 p-6 pr-24 text-white shadow-md"><div className="absolute right-4 top-4"><PageBack /></div><p className="text-xs uppercase tracking-widest text-cyan-200">Leadership overview</p><h1 className="mt-2 text-3xl font-semibold">Director Dashboard</h1><p className="mt-2 text-cyan-100">Company performance and collections in one place.</p></header>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><label htmlFor="company" className="mr-3 text-sm font-medium">Company</label><select id="company" value={company} disabled={loading} onChange={e => setCompany(e.target.value)} className="rounded-lg border border-slate-300 p-2"><option value="">All Assigned Companies</option>{data?.companies.map(c => <option key={c.orgId} value={c.orgId}>{c.orgName}</option>)}</select></div><button disabled={loading} className="rounded-lg border px-4 py-2" onClick={() => setRefresh(n => n + 1)}>Refresh</button></div>
    {loading && <p role="status">Loading company totals?</p>}{error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">{error}</p>}
    {data && <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[["Companies in view", String(data.summary.length)], ["Total Receivable", amount(total("receivable"))], ["Received", amount(total("received"))], ["Outstanding", amount(total("outstanding"))], ["Overdue", amount(total("overdue"))]].map(([label, value]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-3 break-words text-2xl font-semibold text-cyan-950">{value}</p></article>)}</div>
    <section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="mb-4 text-lg font-semibold">Company comparison</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-slate-200 text-left">{["Company", "Receivable", "Received", "Outstanding", "Overdue"].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{data.summary.map(row => <tr key={row.orgId} className="border-b border-slate-200"><td className="p-3 font-medium">{row.name}</td>{(["receivable", "received", "outstanding", "overdue"] as const).map(key => <td className="p-3 whitespace-nowrap" key={key}>{amount(row[key])}</td>)}</tr>)}</tbody></table></div></section>
    <section className="rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-semibold">Overdue collections</h2><p className="mb-4 text-sm text-slate-500">Up to 20 oldest outstanding invoices</p>{!data.overdue.length ? <p>No overdue collections.</p> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-slate-200 text-left">{["Company", "Customer", "Invoice", "Due date", "Outstanding"].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{data.overdue.map(row => <tr key={row._id} className="border-b border-slate-200"><td className="p-3">{data.companies.find(c => c.orgId === row.orgId)?.orgName}</td><td className="p-3">{row.paymentFrom}</td><td className="p-3">{row.invoiceNo || "?"}</td><td className="p-3 whitespace-nowrap">{new Date(row.dueDate).toLocaleDateString("en-IN")}</td><td className="p-3">{amount(row.balanceReceivableAmount)}</td></tr>)}</tbody></table></div>}</section><p className="text-xs text-slate-500">Updated {new Date(data.updatedAt).toLocaleString("en-IN")} | Assigned companies only</p></>}
  </main>;
}
