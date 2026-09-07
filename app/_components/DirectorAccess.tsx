"use client";
import { useEffect, useState } from "react";
export default function DirectorAccess({ userId }: { userId: string }) {
  const [data, setData] = useState<{ companies: { orgId: string; orgName: string }[]; enabled: boolean; orgIds: string[] } | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { let active = true; fetch(`/api/director-access?userId=${encodeURIComponent(userId)}`).then(async res => { if (res.ok && active) setData(await res.json()); }).catch(() => {}); return () => { active = false; }; }, [userId]);
  if (!data) return null;
  return <section className="rounded-xl border border-cyan-200 bg-cyan-50 p-5 space-y-4">
    <h2 className="font-semibold text-lg">Director Dashboard Access</h2>
    <p className="text-sm text-slate-600">System administrators can assign visibility across selected companies.</p>
    <label className="flex gap-2 items-center"><input type="checkbox" checked={data.enabled} onChange={e => setData({ ...data, enabled: e.target.checked })} />Enable director dashboard</label>
    {data.enabled && <fieldset className="space-y-2"><legend className="font-medium mb-2">Allowed Companies</legend>{data.companies.map(company => <label key={company.orgId} className="flex items-center gap-2"><input type="checkbox" checked={data.orgIds.includes(company.orgId)} onChange={e => setData({ ...data, orgIds: e.target.checked ? [...data.orgIds, company.orgId] : data.orgIds.filter(id => id !== company.orgId) })} />{company.orgName}</label>)}</fieldset>}
    <button type="button" disabled={busy} className="rounded-lg bg-cyan-900 px-4 py-2 text-white disabled:opacity-50" onClick={async () => { setBusy(true); setMessage(""); try { const res = await fetch("/api/director-access", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, enabled: data.enabled, orgIds: data.orgIds }) }); const result = await res.json(); setMessage(result.message); } catch { setMessage("Could not save access. Try again."); } finally { setBusy(false); } }}>{busy ? "Saving?" : "Save Director Access"}</button>
    <p role="status" className="text-sm">{message}</p>
  </section>;
}
