"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PageHeader from "@/app/_components/PageHeader";
import { useSession } from "next-auth/react";
import Notes from "@/app/_components/Notes";
import { CheckCircle2, ShieldCheck, ImageIcon, FileText, Upload, Loader2, ExternalLink, Download, Trash2, Maximize2, Minimize2, Percent } from "lucide-react";
import UserSearch from "@/app/_components/searches/UserSearch";
import AmountToWords from "@/app/_components/AmountToWords";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { validMoney, money } from "@/lib/receivableCalculation";
import PaymentToSearch from "@/app/_components/searches/PaymentToSearch";
import VendorFields from "@/app/_components/VendorFields";
import { VENDOR_TYPE, cleanVendorBank, validateVendorBank } from "@/lib/vendorBank";
import { PersonAvatar } from "@/app/_components/PersonAvatar";
import WorkOrderSearch from "@/app/_components/searches/WorkOrderSearch";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";

type ListItem = {
  _id: string;
  listItem: string;
};

type FundRequestForm = Record<string, unknown>;

async function safeJson(res: Response, fallback: unknown = null): Promise<unknown> {
  try {
    const text = await res.text();
    if (!text) return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export default function EditFR() {
  const router = useRouter();
  const params = useParams();
  const { data: session, status } = useSession();

  const [form, setForm] = useState<FundRequestForm>({});
  const [lists, setLists] = useState<Record<string, ListItem[]>>({
    priority: [],
    paymentType: [],
    frType: [],
    vertical: [],
    state: [],
  });

  const [role, setRole] = useState("");
  const [designation, setDesignation] = useState("");
  const isAdmin = role === "ADMIN" || role === "SYS_ADMIN" || role === "MANAGER";
  const isDirector = designation === "Director";

  const isLocked = (form.isAuthorized === true) || (form.status === "Rejected");
  const isPageReadOnly = !isAdmin || isLocked;

  const [subVerticals, setSubVerticals] = useState<ListItem[]>([]);
  const [message, setMessage] = useState("");
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [unapproveDialogOpen, setUnapproveDialogOpen] = useState(false);
  const [docs, setDocs] = useState<
    { _id: string; fileName: string; filePath: string; fileType: string; invoiceNo?: string }[]
  >([]);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docInvoiceNo, setDocInvoiceNo] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editInvoiceNoValue, setEditInvoiceNoValue] = useState("");
  const [savingInvoiceNo, setSavingInvoiceNo] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<{ _id: string; fileName: string; filePath: string; fileType: string; invoiceNo?: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const [payments, setPayments] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  const fetchList = async (name: string, orgId: string) => {
    const res = await fetch(`/api/system-list?listName=${name}&orgId=${orgId}`);

    if (!res.ok) {
      console.error("Failed to fetch list:", name, res.status);
      return [];
    }

    const data = await safeJson(res, { data: [] });

    if (!data) return [];

    if (Array.isArray(data)) return data as ListItem[];

    if (Array.isArray((data as Record<string, unknown>).data)) {
      const inner = (data as Record<string, unknown>).data as unknown[];
      if (Array.isArray(inner[0])) return inner[0] as ListItem[];
      return inner as ListItem[];
    }

    return ((data as Record<string, unknown>).data as ListItem[]) || [];
  };

  useEffect(() => {
    if (status !== "authenticated") return;

    const init = async () => {
      const orgId = session?.user?.orgId;
      if (!orgId) return;

      setRole(session?.user?.role || "");
      setDesignation(session?.user?.designation || "");

      const fr = (await (await fetch(`/api/fund-request/${params.id}`)).json()) as FundRequestForm;

      const [p, pt, ft, v, st] = await Promise.all([
        fetchList("Priority", orgId),
        fetchList("Payment Type", orgId),
        fetchList("FR Type", orgId),
        fetchList("VERTICAL", orgId),
        fetchList("State", orgId),
      ]);

      setLists({
        priority: p,
        paymentType: pt,
        frType: ft,
        vertical: v,
        state: st,
      });

      setForm(fr);

      if (fr.vertical) {
        const sv = await fetchList(fr.vertical as string, orgId);
        setSubVerticals(sv);
      }

      if (fr.frNo) {
        const docsRes = await fetch(
          `/api/fund-request/documents?requestNo=${fr.frNo}&orgId=${orgId}`,
        );
        if (docsRes.ok) {
          const docsData = await docsRes.json();
          setDocs(docsData.data || []);
        }
      }
    };

    init();
  }, [status, session?.user?.role, session?.user?.designation, session?.user?.orgId, params.id]);

  useEffect(() => {
    if (!form.vertical || !session?.user?.orgId) return;

    fetchList(form.vertical as string, session.user.orgId).then(setSubVerticals);
  }, [form.vertical, session?.user?.orgId]);

  const autoSave = async (updatedForm: FundRequestForm) => {
    const res = await fetch(`/api/fund-request/${params.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updatedForm),
    });

    if (!res.ok) {
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        data = { message: "Server error" };
      }
      throw new Error(data.message || "Failed to save");
    }
  };

  const approveFundRequest = async () => {
    if (!isDirector || isLocked || form.isApproved) return;

    const updatedForm = {
      ...form,
      isApproved: true,
      approvedBy: session?.user?.employeeName || "",
      approvalDate: new Date().toISOString(),
    };

    try {
      await autoSave(updatedForm);
      setForm(updatedForm);
      setMessage("Fund request approved successfully");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    }
  };

  const authorizeFundRequest = async () => {
    if (!form.isApproved || !isDirector || isLocked || form.isAuthorized) return;

    const updatedForm = {
      ...form,
      isAuthorized: true,
      authorizedBy: session?.user?.employeeName || "",
      authorizationDate: new Date().toISOString(),
    };

    try {
      await autoSave(updatedForm);
      setForm(updatedForm);
      setMessage("Fund request authorized successfully");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    }
  };

  const unapproveFundRequest = async () => {
    if (!isDirector || isLocked || !form.isApproved) return;

    const updatedForm = {
      ...form,
      isApproved: false,
      approvedBy: "",
      approvalDate: "",
    };

    try {
      await autoSave(updatedForm);
      setForm(updatedForm);
      setMessage("Fund request unapproved successfully");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    }
  };

  const handleSave = async () => {
    if (form.paymentToType === VENDOR_TYPE) {
      if (!String(form.paymentTo ?? "").trim()) {
        alert("Vendor Name is required");
        return;
      }
      const bankError = validateVendorBank(
        cleanVendorBank({
          bankName: form.vendorBankName,
          accountNo: form.vendorAccountNo,
          branchName: form.vendorBranchName,
          ifsc: form.vendorIfsc,
        }),
      );
      if (bankError) {
        alert(bankError);
        return;
      }
    }
       for (const field of ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"] as const) {
      const value = form[field];
      if (value !== undefined && value !== null && value !== "" && !validMoney(value as string)) {
        alert("Enter non-negative amounts with at most two decimal places");
        return;
      }
    }
    try {
      const res = await fetch(`/api/fund-request/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        let data: any = {};
        try {
          data = await res.json();
        } catch {
          data = { message: "Server error" };
        }
        throw new Error(data.message || "Failed to save fund request");
      }

      router.push("/fund-request");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    }
  };

  const handleReject = async () => {
    const updatedForm = {
      ...form,
      status: "Rejected",
    };

    try {
      const res = await fetch(`/api/fund-request/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedForm),
      });

      if (!res.ok) {
        let data: any = {};
        try {
          data = await res.json();
        } catch {
          data = { message: "Server error" };
        }
        throw new Error(data.message || "Failed to reject fund request");
      }

      setForm(updatedForm);
      setMessage("Fund request rejected");
      router.push("/fund-request");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    }
  };

  const uploadDocument = async () => {
    if (!docFile) return;
    if (!form.frNo) {
      alert("FR number not available");
      return;
    }

    setUploadingDoc(true);
    try {
      const uploadForm = new FormData();
      uploadForm.append("file", docFile);
      uploadForm.append("requestNo", form.frNo as string);
      uploadForm.append("invoiceNo", docInvoiceNo);

      const res = await fetch("/api/fund-request/upload", {
        method: "POST",
        body: uploadForm,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Upload failed");
      }

      setDocFile(null);
      setDocInvoiceNo("");
      setUploadDialogOpen(false);

      const docsRes = await fetch(
        `/api/fund-request/documents?requestNo=${form.frNo}&orgId=${session?.user?.orgId}`,
      );
      if (docsRes.ok) {
        const docsData = await docsRes.json();
        setDocs(docsData.data || []);
      }
    } catch (err: any) {
      alert(err.message || "Upload failed");
    } finally {
      setUploadingDoc(false);
    }
  };

  const saveInvoiceNo = async (docId: string) => {
    setSavingInvoiceNo(true);
    try {
      const res = await fetch(`/api/fund-request/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceNo: editInvoiceNoValue }),
      });

      if (!res.ok) {
        const data = await safeJson(res, {}) as { message?: string };
        throw new Error(data.message || "Failed to update Invoice No.");
      }

      setDocs((prev) =>
        prev.map((d) => (d._id === docId ? { ...d, invoiceNo: editInvoiceNoValue } : d)),
      );
      setEditingDocId(null);
    } catch (err: any) {
      alert(err.message || "Failed to update Invoice No.");
    } finally {
      setSavingInvoiceNo(false);
    }
  };

  const downloadDocument = async (doc: { _id: string; fileName: string; filePath: string; fileType: string }) => {
    try {
      const res = await fetch(doc.filePath);

      if (!res.ok) throw new Error("Download failed");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      alert(err.message || "Download failed");
    }
  };

  const deleteDocument = async (doc: { _id: string; fileName: string; filePath: string; fileType: string }) => {
    if (!confirm(`Delete "${doc.fileName}"?`)) return;

    try {
      const res = await fetch(`/api/fund-request/documents/${doc._id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Delete failed");
      }

      setDocs((prev) => prev.filter((d) => d._id !== doc._id));
      setPreviewOpen(false);
      setPreviewDoc(null);
    } catch (err: any) {
      alert(err.message || "Delete failed");
    }
  };
    // ---------------- GST & TDS DEDUCTIONS (reference-only breakdown) ----------------
  const enteredAmount = Number(form.amount || 0);
  const usesBreakdown = (["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"] as const)
    .some((field) => form[field] !== undefined && form[field] !== null && form[field] !== "");
  const referenceTotal = money(Number((form.baseAmount as string) || 0) + Number((form.gstAmount as string) || 0));
  const referenceMatches = money(referenceTotal) === money(enteredAmount);

  return (
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      <PageHeader title="Edit Fund Request" />

      {message && (
        <div
          className={`p-3 rounded-md text-sm ${
            message.includes("successfully") || message.includes("approved") || message.includes("authorized")
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        {/* 🔵 SUMMARY */}
        <div className="xl:col-span-1 border rounded-lg p-4 space-y-3 text-sm bg-white">
          <h2 className="font-semibold border-b pb-2">Summary</h2>

          <div>
            <label className="text-sm font-medium">FR No</label>
            <Input value={(form.frNo as string) || ""} disabled />
          </div>

          {/* FR TYPE */}
          <div>
            <label className="text-sm font-medium">Type</label>
            <select
              disabled={isPageReadOnly}
              className="border p-2 w-full rounded-md"
              value={(form.frType as string) || ""}
              onChange={(e) => setForm({ ...form, frType: e.target.value })}
            >
              <option value="">Select</option>

              {lists.frType.map((p) => (
                <option key={p._id} value={p.listItem}>
                  {p.listItem}
                </option>
              ))}
            </select>
          </div>

          {/* PAYMENT TYPE */}
          <div>
            <label className="text-sm font-medium">Payment Type</label>

            <select
              disabled={isPageReadOnly}
              className="border p-2 w-full rounded-md"
              value={(form.paymentType as string) || ""}
              onChange={(e) =>
                setForm({ ...form, paymentType: e.target.value })
              }
            >
              <option value="">Select</option>

              {lists.paymentType.map((p) => (
                <option key={p._id} value={p.listItem}>
                  {p.listItem}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Amount</label>

            <Input
              type="number"
              value={(form.amount as string) || ""}
              onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })}
              disabled={isPageReadOnly}
            />
          </div>

          <div>
            <label className="text-sm font-medium">Vertical</label>

            <select
              className="border p-2 w-full rounded-md"
              disabled={isPageReadOnly}
              value={(form.vertical as string) || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  vertical: e.target.value,
                  subVertical: "",
                })
              }
            >
              <option value="">Select</option>

              {lists.vertical.map((v) => (
                <option key={v._id} value={v.listItem}>
                  {v.listItem}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Sub Vertical</label>

            <select
              className="border p-2 w-full rounded-md"
              disabled={isPageReadOnly}
              value={(form.subVertical as string) || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  subVertical: e.target.value,
                })
              }
            >
              <option value="">Select</option>

              {subVerticals.map((sv) => (
                <option key={sv._id} value={sv.listItem}>
                  {sv.listItem}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Status</label>

            <Input value={(form.status as string) || ""} disabled />
          </div>

          <div>
            <label className="text-sm font-medium">Priority</label>

            <select
              className="border p-2 w-full rounded-md"
              disabled={isPageReadOnly}
              value={(form.paymentPriority as string) || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  paymentPriority: e.target.value,
                })
              }
            >
              <option value="">Select</option>

              {lists.priority.map((p) => (
                <option key={p._id} value={p.listItem}>
                  {p.listItem}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-medium">Due Date</label>

            <Input
              disabled={isPageReadOnly}
              type="date"
              value={(form.dueDate as string)?.substring(0, 10) || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  dueDate: e.target.value,
                })
              }
            />
          </div>

          <div>
            <label className="text-sm font-medium">Invoice No.</label>
            <Input
              disabled={isPageReadOnly}
              value={(form.invoiceNo as string) || ""}
              onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
            />
          </div>

          <div>
            <label className="text-sm font-medium">Invoice Date</label>
            <Input
              disabled={isPageReadOnly}
              type="date"
              value={(form.invoiceDate as string)?.substring(0, 10) || ""}
              onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
            />
          </div>
        </div>

        {/* 🟢 MAIN */}
        <div className="xl:col-span-3 space-y-4">
          {/* DESCRIPTION */}
          <div className="border rounded-lg p-4 space-y-2 bg-white">
            <h2 className="font-semibold border-b pb-2">Description</h2>

            <Textarea
              disabled={isPageReadOnly}
              className="min-h-[120px]"
              value={(form.description as string) || ""}
              onChange={(e) =>
                setForm({
                  ...form,
                  description: e.target.value,
                })
              }
            />
          </div>
          {/* APPROVAL */}
          <div className="border rounded-lg p-4 space-y-4 bg-white">
            <h2 className="font-semibold border-b pb-2">Approval & Tracking</h2>

            {/* ROW 1 */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Requested By</label>

                <div className="mt-2 flex items-center gap-2">
                  <PersonAvatar name={form.requestedBy as string} photo={form.requestedByPhoto as string} />
                  <Input value={(form.requestedBy as string) || ""} disabled />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Requested Date</label>

                <Input
                  type="date"
                  value={(form.requestedDate as string)?.substring(0, 10) || ""}
                  disabled={isPageReadOnly}
                />
              </div>
            </div>

            {/* ROW 2 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="text-sm font-medium">Approval Status</label>
                <div className="mt-2">
                  {form.isApproved ? (
                    <div>
                      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-green-200 bg-green-50">
                        <span className="text-green-600 text-xl">✔</span>
                        <div>
                          <span className="text-sm font-medium text-green-700">Approved</span>
                          <p className="text-xs text-green-600">
                            By {form.approvedBy as string} on {(form.approvalDate as string)?.substring(0, 10)}
                          </p>
                        </div>
                      </div>
                      {isDirector && !isLocked && (
                        <div className="mt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setUnapproveDialogOpen(true)}
                            className="text-red-600 border-red-200 hover:bg-red-50"
                          >
                            Unapprove
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <Button
                      onClick={() => setApproveDialogOpen(true)}
                      disabled={!isDirector || isLocked}
                      className="bg-cyan-900 hover:bg-cyan-600 text-white"
                    >
                      <CheckCircle2 className="h-4 w-4 mr-2" />
                      Approve
                    </Button>
                  )}
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Approved By</label>

                <div className="mt-2 flex items-center gap-2">
                  <PersonAvatar name={form.approvedBy as string} photo={form.approvedByPhoto as string} />
                  <Input value={(form.approvedBy as string) || ""} disabled />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Approved Date</label>

                <Input
                  type="date"
                  value={(form.approvalDate as string)?.substring(0, 10) || ""}
                  disabled
                />
              </div>
            </div>

            {/* ROW 3 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="text-sm font-medium">Authorization Status</label>
                <div className="mt-2">
                  {form.isAuthorized ? (
                    <div className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-green-200 bg-green-50">
                      <span className="text-green-600 text-xl">✔</span>
                      <div>
                        <span className="text-sm font-medium text-green-700">Authorized</span>
                        <p className="text-xs text-green-600">
                          By {form.authorizedBy as string} on {(form.authorizationDate as string)?.substring(0, 10)}
                        </p>
                      </div>
                    </div>
                  ) : form.isApproved ? (
                    <Button
                      onClick={authorizeFundRequest}
                      disabled={!isDirector || isLocked}
                      className="bg-cyan-900 hover:bg-cyan-600 text-white"
                    >
                      <ShieldCheck className="h-4 w-4 mr-2" />
                      Authorize
                    </Button>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-gray-200 bg-gray-50 opacity-60">
                      <span className="text-gray-400 text-xl">✖</span>
                      <span className="text-sm font-medium text-gray-500">Not Authorized</span>
                    </div>
                  )}
                </div>
                {!form.isApproved && isDirector && !isLocked && (
                  <p className="text-xs text-orange-500 mt-1">Approve first to authorize</p>
                )}
              </div>

              <div>
                <label className="text-sm font-medium">Authorized By</label>

                <div className="mt-2 flex items-center gap-2">
                  <PersonAvatar name={form.authorizedBy as string} photo={form.authorizedByPhoto as string} />
                  <Input value={(form.authorizedBy as string) || ""} disabled />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Authorized Date</label>

                <Input
                  type="date"
                  value={(form.authorizationDate as string)?.substring(0, 10) || ""}
                  disabled
                />
              </div>
            </div>

            {form.status === "Rejected" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-sm font-medium">Rejected By</label>
                  <div className="mt-2 flex items-center gap-2">
                    <PersonAvatar name={form.rejectedBy as string} photo={form.rejectedByPhoto as string} />
                    <Input value={(form.rejectedBy as string) || ""} disabled />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* PAYMENT */}
          <div className="border rounded-lg p-4 bg-white">
            <h2 className="font-semibold border-b pb-2 mb-4">Payment Info</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Payment To Type</label>

                <select
                  className="border p-2 w-full rounded-md"
                  disabled={isPageReadOnly}
                  value={(form.paymentToType as string) || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      paymentToType: e.target.value,
                      paymentTo: "",
                      paymentToPhoto: null,
                      vendorBankName: "",
                      vendorAccountNo: "",
                      vendorBranchName: "",
                      vendorIfsc: "",
                    })
                  }
                >
                  <option value="">Select</option>
                  <option value="Employee">Employee</option>
                  <option value="Client">Client</option>
                  <option value="Vendors">Vendors</option>
                </select>
              </div>

              {form.paymentToType === VENDOR_TYPE ? (
                <VendorFields
                  orgId={session?.user?.orgId || ""}
                  disabled={isPageReadOnly}
                  vendorName={String(form.paymentTo ?? "")}
                  bank={{
                    bankName: String(form.vendorBankName ?? ""),
                    accountNo: String(form.vendorAccountNo ?? ""),
                    branchName: String(form.vendorBranchName ?? ""),
                    ifsc: String(form.vendorIfsc ?? ""),
                  }}
                  onChange={({ vendorName, bank }) =>
                    setForm((prev) => ({
                      ...prev,
                      paymentTo: vendorName,
                      paymentToPhoto: null,
                      vendorBankName: bank.bankName,
                      vendorAccountNo: bank.accountNo,
                      vendorBranchName: bank.branchName,
                      vendorIfsc: bank.ifsc,
                    }))
                  }
                />
              ) : (
              <div>
                <label className="text-sm font-medium">Payment To</label>
                <PaymentToSearch
                  orgId={session?.user?.orgId || ""}
                  value={form.paymentTo as string}
                  valuePhoto={form.paymentToPhoto as string}
                  valueType={(form.paymentToType as "Employee" | "Client" | "") || ""}
                  restrictType={(form.paymentToType as "Employee" | "Client" | "") || ""}
                  disabled={isPageReadOnly || !form.paymentToType}
                  placeholder={form.paymentToType ? "Search Payment To..." : "Select Payment To Type first"}
                  onSelect={(item) => {
                    setForm({
                      ...form,
                      paymentTo: item.name,
                      paymentToType: item.type,
                      paymentToPhoto: item.photo || null,
                    });
                  }}
                />
              </div>
              )}
              <div>
                <label className="text-sm font-medium">State</label>

                <select
                  className="border p-2 w-full rounded-md"
                  disabled={isPageReadOnly}
                  value={(form.state as string) || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      state: e.target.value,
                    })
                  }
                >
                  <option value="">Select</option>

                  {lists.state.map((s) => (
                    <option key={s._id} value={s.listItem}>
                      {s.listItem}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
                    {/* GST & TDS DEDUCTIONS */}
          <Card className="overflow-hidden border-0 shadow-lg rounded-2xl">
            <CardHeader className="py-3 px-5 border-b bg-white">
              <CardTitle className="flex items-center gap-2">
                <div className="h-6 w-1.5 rounded-full bg-amber-500" />
                <Percent className="h-5 w-5" />
                <span className="text-sm font-bold text-slate-800 tracking-wide uppercase">
                  GST & TDS Deductions
                </span>
              </CardTitle>
            </CardHeader>

            <CardContent className="p-6 bg-slate-50">
              <p className="text-sm text-slate-600 mb-4">Base + GST is compared with the entered Request Amount. GST, TDS, Penalty and Other deductions are saved for information only and do not change the Request Amount.</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="font-bold">Base Amount</Label>

                  <AmountToWords
                    amount={String((form.baseAmount as string) || "")}
                    readOnly={isPageReadOnly}
                    onChange={(val) =>
                      setForm((prev) => ({
                        ...prev,
                        baseAmount: val,
                      }))
                    }
                  />
                </div>

                <div>
                  <Label className="font-bold">GST Amount</Label>

                                   <AmountToWords
                    amount={String((form.baseAmount as string) || "")}
                                     readOnly={isPageReadOnly}
                    onChange={(val) =>
                      setForm((prev) => ({
                        ...prev,
                        baseAmount: val,
                      }))
                    }
                  />
                </div>

                <div>
                  <Label className="font-bold">GST Amount</Label>

                  <AmountToWords
                    amount={String((form.gstAmount as string) || "")}
                    readOnly={isPageReadOnly}
                    onChange={(val) =>
                      setForm((prev) => ({
                        ...prev,
                        gstAmount: val,
                      }))
                    }
                  />
                </div>

                {(
                  [
                    ["gstDeduction", "GST Deduction"],
                    ["tdsDeduction", "TDS Deduction"],
                    ["penaltyDeduction", "Penalty Deduction"],
                    ["otherDeduction", "Other Deduction"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <Label htmlFor={field} className="font-bold">{label}</Label>
                    <Input
                      id={field}
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder="Enter amount manually"
                      value={(form[field] as string) ?? ""}
                      disabled={isPageReadOnly}
                      onChange={(e) => setForm((prev) => ({
                        ...prev,
                        [field]: e.target.value,
                      }))}
                    />
                  </div>
                ))}
                <div className="md:col-span-2 rounded-xl border bg-cyan-50 p-4 text-sm space-y-2">
                  <p>Deduction fields are for entry only and do not reduce the request amount.</p>
                  <p className="font-semibold">Request Amount: {enteredAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                </div>

                {usesBreakdown && (
                  <div className="md:col-span-2 rounded-xl border bg-white p-4 text-sm space-y-2">
                    <p className="font-semibold">Reference comparison only</p>
                    <p>Base + GST: {referenceTotal.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                    <p>Entered Request Amount: {enteredAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                    <p className={referenceMatches ? "text-emerald-700" : "text-amber-700"}>
                      {referenceMatches ? "Amounts match." : "Amounts do not match. This is informational and does not block saving."}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* DOCUMENTS */}
          <div className="border rounded-lg p-4 bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold border-b pb-2">Documents</h2>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setUploadDialogOpen(true)}
                className="text-cyan-700 border-cyan-200 hover:bg-cyan-50"
              >
                <Upload className="h-4 w-4 mr-1" />
                Upload
              </Button>
            </div>

            {docs.length === 0 && (
              <p className="text-sm text-slate-500">No documents uploaded</p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {docs.map((doc) => {
                const isImage = doc.fileType.startsWith("image/");
                const isPdf = doc.fileType === "application/pdf";
                return (
                  <div key={doc._id}>
                  <button
                    onClick={async () => {
                      setPreviewDoc(doc);
                      setPreviewOpen(true);
                      setIsPreviewMaximized(false);

                      if (form.frNo) {
                        setLoadingPayments(true);
                        try {
                          const res = await fetch(
                            `/api/payment/by-requestNo?requestNo=${form.frNo}`,
                          );
                          if (res.ok) {
                            const data = await res.json();
                            setPayments(data.data || []);
                          }
                        } catch {
                          setPayments([]);
                        } finally {
                          setLoadingPayments(false);
                        }
                      }
                    }}
                    className="border rounded-lg p-3 bg-gray-50 flex flex-col items-center gap-2 hover:border-cyan-400 hover:shadow-sm transition-colors text-left w-full"
                  >
                    {isImage ? (
                      <img
                        src={doc.filePath}
                        alt={doc.fileName}
                        className="max-h-32 object-contain rounded"
                      />
                    ) : isPdf ? (
                      <div className="w-full flex flex-col items-center gap-1">
                        <FileText className="h-8 w-8 text-red-500" />
                        <span className="text-xs text-slate-700 text-center break-all">
                          {doc.fileName}
                        </span>
                        <span className="text-[10px] text-slate-500">Click to preview</span>
                      </div>
                    ) : (
                      <div className="w-full flex flex-col items-center gap-1">
                        <FileText className="h-8 w-8 text-slate-400" />
                        <span className="text-xs text-slate-700 text-center break-all">
                          {doc.fileName}
                        </span>
                        <span className="text-[10px] text-slate-500">Click to preview</span>
                      </div>
                    )}
                  </button>

                  {editingDocId === doc._id ? (
                    <div
                      className="flex items-center gap-1 mt-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Input
                        type="text"
                        value={editInvoiceNoValue}
                        onChange={(e) => setEditInvoiceNoValue(e.target.value)}
                        placeholder="Invoice No."
                        className="h-7 text-xl"
                        autoFocus
                      />
                      <Button
                        size="sm"
                        className="h-7 px-2 bg-cyan-900 hover:bg-cyan-600"
                        disabled={savingInvoiceNo}
                        onClick={() => saveInvoiceNo(doc._id)}
                      >
                        {savingInvoiceNo ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Save"
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2"
                        onClick={() => setEditingDocId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingDocId(doc._id);
                        setEditInvoiceNoValue(doc.invoiceNo || "");
                      }}
                      className="text-[21px] text-slate-500 hover:text-cyan-700 mt-1 text-center truncate w-full"
                    >
                      {doc.invoiceNo ? `Invoice: ${doc.invoiceNo}` : "+ Add Invoice No."}
                    </button>
                  )}
                </div>
              );
              })}
            </div>
          </div>

          {/* Upload Document Dialog */}
          <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload Document</DialogTitle>
                <DialogDescription>
                  Upload a relevant document for this fund request.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <Input
                  type="file"

                  onChange={(e) =>
                    setDocFile(e.target.files?.[0] || null)
                  }
                />
                <p className="text-sm text-slate-500">All file types are compressed automatically when over 500 KB. ZIP files contain the original document; download and extract to open. Maximum saved size: 500 KB. Source limit: 20 MB.</p>
                <Input
                  type="text"
                  placeholder="Invoice No."
                  value={docInvoiceNo}
                  onChange={(e) => setDocInvoiceNo(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    setUploadDialogOpen(false);
                    setDocFile(null);
                    setDocInvoiceNo("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={uploadDocument}
                  disabled={!docFile || uploadingDoc}
                  className="bg-cyan-900 hover:bg-cyan-600"
                >
                  {uploadingDoc && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  {uploadingDoc ? "Compressing and uploading..." : "Upload"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* TENDER + WO INFO */}
          <div className="border rounded-lg p-4 bg-white">
            <h2 className="font-semibold border-b pb-2 mb-4">
              Tender & Work Order Info
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Work Order No</label>
                <WorkOrderSearch
                  orgId={session?.user?.orgId || ""}
                  value={form.woNo as string}
                  disabled={isPageReadOnly}
                  onSelect={(wo) => {
                    setForm({
                      ...form,
                      woNo: wo.woNo,
                      woTitle: wo.woTitle,
                    });
                  }}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Work Order Title</label>

                <Input disabled value={(form.woTitle as string) || ""} />
              </div>

              <div>
                <label className="text-sm font-medium">Tender No</label>

                <Input
                  disabled={isPageReadOnly}
                  value={(form.tenderNo as string) || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      tenderNo: e.target.value,
                    })
                  }
                />
              </div>

              <div>
                <label className="text-sm font-medium">Tender Name</label>

                <Input
                  disabled={isPageReadOnly}
                  value={(form.tenderName as string) || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      tenderName: e.target.value,
                    })
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* 🟡 NOTES */}
        <div className="xl:col-span-1 border rounded-lg p-2 bg-white min-h-[300px] xl:max-h-[85vh] overflow-y-auto">
          <Notes
            user={session?.user}
            entityType="FundRequest"
            entityId={params.id}
          />
        </div>
      </div>

      {/* SAVE */}
      {isAdmin && !isLocked && (
        <div className="sticky bottom-0 z-30 flex justify-end gap-3.5 border-t bg-white/95 py-3 backdrop-blur">
          <Button
            onClick={handleSave}
            className="bg-cyan-900 hover:bg-cyan-600 hover:text-black"
          >
            Save
          </Button>
          <Button
            onClick={handleReject}
            className="bg-orange-700 hover:bg-orange-500 hover:text-black"
          >
            Reject
          </Button>

        </div>
      )}

      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Approval</DialogTitle>
            <DialogDescription>
              Are you sure you want to approve this fund request? This action will mark the request as approved and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setApproveDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="bg-cyan-900 hover:bg-cyan-600 text-white"
              onClick={() => {
                setApproveDialogOpen(false);
                approveFundRequest();
              }}
            >
              Yes, Approve
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={unapproveDialogOpen} onOpenChange={setUnapproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Unapproval</DialogTitle>
            <DialogDescription>
              Are you sure you want to unapprove this fund request? This will revert the approval status.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setUnapproveDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setUnapproveDialogOpen(false);
                unapproveFundRequest();
              }}
            >
              Yes, Unapprove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className={isPreviewMaximized ? "sm:max-w-[95vw] max-w-[95vw] w-[95vw] h-[90vh] overflow-y-auto" : "sm:max-w-4xl max-w-4xl"}>
          <DialogHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-cyan-700" />
                  {previewDoc?.fileName || "Document Preview"}
                </DialogTitle>
                {previewDoc?.fileType && (
                  <DialogDescription>
                    {previewDoc.fileType}
                    {previewDoc.invoiceNo ? ` · Invoice: ${previewDoc.invoiceNo}` : ""}
                  </DialogDescription>
                )}
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setIsPreviewMaximized((v) => !v)}
                title={isPreviewMaximized ? "Restore" : "Maximize"}
              >
                {isPreviewMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </Button>
            </div>
          </DialogHeader>

          <div className="space-y-4">
            <div className="border rounded-lg bg-gray-50 flex items-center justify-center min-h-[200px]">
              {previewDoc && previewDoc.fileType.startsWith("image/") && (
                <img
                  src={previewDoc.filePath}
                  alt={previewDoc.fileName}
                  className={
                    isPreviewMaximized
                      ? "max-h-[80vh] max-w-full object-contain rounded"
                      : "max-h-[60vh] object-contain rounded"
                  }
                />
              )}
              {previewDoc && previewDoc.fileType === "application/pdf" && (
                <iframe
                  src={previewDoc.filePath}
                  title={previewDoc.fileName}
                  className={isPreviewMaximized ? "w-full h-[80vh] rounded" : "w-full h-[60vh] rounded"}
                />
              )}
              {previewDoc && !previewDoc.fileType.startsWith("image/") && previewDoc.fileType !== "application/pdf" && (
                <div className="flex flex-col items-center justify-center gap-3 py-12">
                  <FileText className="h-16 w-16 text-slate-300" />
                  <p className="text-sm text-slate-600">{previewDoc.fileType === "application/zip" ? "This ZIP contains your original document. Download and extract it to open." : "Inline preview is not available for this file type."}</p>
                  <Button
                    variant="outline"
                    onClick={() => window.open(previewDoc.filePath, "_blank")}
                    className="gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Open in new tab
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => previewDoc && downloadDocument(previewDoc)}
                  className="gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download
                </Button>

                <Button
                  variant="destructive"
                  onClick={() => previewDoc && deleteDocument(previewDoc)}
                  className="gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>

                <div className="flex-1" />

                <Button
                  variant="outline"
                  onClick={() => {
                    setPreviewOpen(false);
                    setPreviewDoc(null);
                    setIsPreviewMaximized(false);
                  }}
                >
                  Close
                </Button>
              </div>

              <div className="border rounded-lg p-4 bg-white">
                <h3 className="font-semibold text-sm text-slate-700 mb-2">Related Payments</h3>
                {loadingPayments ? (
                  <p className="text-sm text-slate-500">Loading payments...</p>
                ) : payments.length === 0 ? (
                  <p className="text-sm text-slate-500">No payments found for this fund request.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Payment No</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Payment To</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payments.map((p: any) => (
                          <TableRow key={p._id}>
                            <TableCell>{p.requestNo || p._id}</TableCell>
                            <TableCell>{p.status}</TableCell>
                            <TableCell>₹ {Number(p.requestAmount || 0).toLocaleString("en-IN")}</TableCell>
                            <TableCell>{p.paymentToIsPerson ? <PersonAvatar name={p.paymentTo} photo={p.paymentToPhoto} className="inline-block align-middle mr-2" /> : null}{p.paymentTo}</TableCell>
                            <TableCell>{p.requestedDate ? new Date(p.requestedDate).toLocaleDateString("en-IN") : "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}