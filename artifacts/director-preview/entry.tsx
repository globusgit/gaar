import React from "react";
import { createRoot } from "react-dom/client";
import Dashboard from "../../app/(main)/director-dashboard/page";
const companies = [{ orgId: "A", orgName: "Company A" }, { orgId: "B", orgName: "Company B" }, { orgId: "C", orgName: "Company C" }];
const summary = companies.map((c, i) => ({ orgId: c.orgId, name: c.orgName, receivable: [1180000, 820000, 450000][i], received: [780000, 500000, 300000][i], outstanding: [400000, 320000, 150000][i], overdue: [120000, 80000, 0][i] }));
window.fetch = async (url) => { const id = new URL(String(url), location.href).searchParams.get("orgId"); return new Response(JSON.stringify({ companies, summary: summary.filter(c => !id || c.orgId === id), overdue: [{ _id: "1", orgId: "A", paymentFrom: "Sample customer A", invoiceNo: "INV-001", dueDate: "2026-08-01", balanceReceivableAmount: 120000 }, { _id: "2", orgId: "B", paymentFrom: "Sample customer B", invoiceNo: "INV-002", dueDate: "2026-08-10", balanceReceivableAmount: 80000 }].filter(row => !id || row.orgId === id), updatedAt: new Date().toISOString() }), { status: 200 }); };
createRoot(document.getElementById("root")!).render(<><div style={{ background: "#fef3c7", padding: 12, textAlign: "center" }}>DESIGN PREVIEW - Sample data only</div><Dashboard /></>);
