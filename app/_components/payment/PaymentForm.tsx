import PageBack from "@/app/_components/PageBack";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import AmountToWords from "../AmountToWords";
import Notes from "@/app/_components/Notes";
import { validMoney, money } from "@/lib/receivableCalculation";

import UserSearch from "@/app/_components/searches/UserSearch";
import PaymentToSearch from "@/app/_components/searches/PaymentToSearch";
import { PersonAvatar } from "@/app/_components/PersonAvatar";

import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/table";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

import {
  Plus,
  Save,
  IndianRupee,
  CheckCircle2,
  ShieldCheck,
  FileText,
  Download,
  Maximize2,
  Minimize2,
  ExternalLink,
  Clock,
  BadgeCheck,
  Percent,
} from "lucide-react";

export default function PaymentForm({ id }: { id?: string }) {
  const router = useRouter();

  const { data: session } = useSession();
  const orgId = session?.user?.orgId || "INTR";

  const [form, setForm] = useState<any>({});
  const [verticals, setVerticals] = useState<any[]>([]);
  const [subVerticals, setSubVerticals] = useState<any[]>([]);
  const [statusList, setStatusList] = useState<any[]>([]);
  const [priorityList, setPriorityList] = useState<any[]>([]);
  const [stateList, setStateList] = useState<any[]>([]);
  const [paymentTypeList, setPaymentTypeList] = useState<any[]>([]);
  const [txnTypeList, setTxnTypeList] = useState<any[]>([]);

  const [showTxnForm, setShowTxnForm] = useState(false);

  const [transactions, setTransactions] = useState<any[]>([]);
  const [bankFeeForm, setBankFeeForm] = useState({
    amount: "",
    transactionDate: "",
    notes: "",
  });
  const [addingBankFee, setAddingBankFee] = useState(false);
  const [txnForm, setTxnForm] = useState<any>({
    amount: "",
    txnDate: "",
    txnType: "",
    paidTo: "",
    entityType: "PAYMENT",
    entityId: id,
    transactionNote: "",
    orgId: "",
    issuedDate: "",
    isPDCheque: false,
  });
  const [clearingChequeId, setClearingChequeId] = useState<string | null>(null);
  const [docs, setDocs] = useState<
    { _id: string; fileName: string; filePath: string; fileType: string; invoiceNo?: string }[]
  >([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<
    { _id: string; fileName: string; filePath: string; fileType: string; invoiceNo?: string } | null
  >(null);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);

  const downloadDocument = async (doc: { fileName: string; filePath: string }) => {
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

  const isAuthorized = form?.isAuthorized;
  const isPaid = form?.status === "Paid";
  const isBalanceZero = Number(form?.balanceAmount) <= 0;

  // Lock entire payment editing if status is Paid
  const isPaymentLocked = isPaid;

  // Lock FR related fields once authorized
  const isFRLocked = isAuthorized;
  const supportsBankFee = [
    "bg",
    "emd",
    "corpus fund",
    "document fee",
    "transaction fee",
  ].includes(String(form?.paymentType || "").trim().toLowerCase());

  const fetchList = async (listName: string) => {
    const res = await fetch(
      `/api/system-list?listName=${listName}&orgId=${orgId}`,
    );

    const data = await res.json();

    return data?.data || [];
  };

  const fetchTransactions = async () => {
    if (!id) return;

    const res = await fetch(
      `/api/transaction?entityType=PAYMENT&entityId=${id}`,
    );

    const data = await res.json();

    setTransactions(data?.data || []);
  };

  useEffect(() => {
    if (!session?.user?.orgId) return;

    fetchList("VERTICAL").then(setVerticals);
    fetchList("Payment Status").then(setStatusList);
    fetchList("Priority").then(setPriorityList);
    fetchList("State").then(setStateList);
    fetchList("Payment Type").then(setPaymentTypeList);
    fetchList("Transaction Type").then(setTxnTypeList);
  }, [session]);

  useEffect(() => {
    if (!form?.vertical) return;

    fetchList(form.vertical).then(setSubVerticals);
  }, [form?.vertical]);

  const fetchPayment = async () => {
    if (!id) return;

    try {
      const res = await fetch(`/api/payment/${id}`);
      const data = await res.json();

      setForm(data?.data || data || {});

      const requestNo = data?.data?.requestNo || data?.requestNo;
      if (requestNo && orgId) {
        const docsRes = await fetch(
          `/api/fund-request/documents?requestNo=${requestNo}&orgId=${orgId}`,
        );
        if (docsRes.ok) {
          const docsData = await docsRes.json();
          setDocs(docsData.data || []);
        }
      }
    } catch (err) {
      console.error("Failed to load payment", err);
    }
  };

  useEffect(() => {
    if (!id) return;

    fetchPayment();
    fetchTransactions();
  }, [id]);

    const handleSubmit = async () => {
    for (const field of ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"]) {
      const value = form[field];
      if (value !== undefined && value !== null && value !== "" && !validMoney(value)) {
        alert("Enter non-negative amounts with at most two decimal places");
        return;
      }
    }

    const method = id ? "PUT" : "POST";
    const url = id ? `/api/payment/${id}` : `/api/payment`;

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          orgId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to save payment");
      }

      router.push("/payments");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    }
  };
  const closeTxnForm = () => {
    setShowTxnForm(false);
  };

  const isChequeTxn =
    String(txnForm.txnType || "").trim().toLowerCase() === "cheque";

  const showChequeColumns =
    isChequeTxn ||
    transactions.some(
      (txn: any) =>
        String(txn.txnType || "").trim().toLowerCase() === "cheque",
    );

  const handleRecordTransaction = async () => {
    if (isChequeTxn && !txnForm.issuedDate) {
      alert("Select the Issued Date for the cheque");
      return;
    }

    try {
      const res = await fetch("/api/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...txnForm,
          orgId,
          entityType: "PAYMENT",
          entityId: id,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.message || "Failed to record transaction");
      }

      setTxnForm({
        amount: "",
        txnDate: "",
        txnType: "",
        paidTo: "",
        entityType: "PAYMENT",
        entityId: id,
        txnNote: "",
        issuedDate: "",
        isPDCheque: false,
      });

      setShowTxnForm(false);
      fetchPayment();
      fetchTransactions();
    } catch (err: any) {
      alert(err.message || "Failed to record transaction");
    }
  };

  const handleClearCheque = async (txnId: string) => {
    if (!confirm("Mark this cheque as cleared? The amount will then count as Paid.")) {
      return;
    }

    try {
      setClearingChequeId(txnId);
      const res = await fetch(`/api/transaction/${txnId}/clear-cheque`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.message || "Failed to clear cheque");
      }

      await fetchPayment();
      await fetchTransactions();
    } catch (err: any) {
      alert(err.message || "Failed to clear cheque");
    } finally {
      setClearingChequeId(null);
    }
  };

  const handleAddBankFee = async () => {
    if (!id) return;

    const amount = Number(bankFeeForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Enter a valid Bank Fee amount");
      return;
    }
    if (!bankFeeForm.transactionDate) {
      alert("Select a Transaction Date");
      return;
    }

    try {
      setAddingBankFee(true);
      const res = await fetch(`/api/payment/${id}/bank-fee`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          transactionDate: bankFeeForm.transactionDate,
          notes: bankFeeForm.notes,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to add Bank Fee");
      }

      setForm(data.data || form);
      setBankFeeForm({ amount: "", transactionDate: "", notes: "" });
      await fetchTransactions();
    } catch (error: any) {
      alert(error.message || "Failed to add Bank Fee");
    } finally {
      setAddingBankFee(false);
    }
  };

  const totalBankFees = useMemo(() => {
    return (form.bankFees || []).reduce(
      (sum: number, item: any) => sum + Number(item.amount || 0),
      0,
    );
  }, [form.bankFees]);

  const balanceAmount = useMemo(() => {
    const requestAmount = Number(form.requestAmount || 0);

    const totalPaid = transactions.reduce((sum: number, item: any) => {
      // Bank fees are already included in totalBankFees below.
      if (String(item.txnType || "").trim().toLowerCase() === "bank fee") {
        return sum;
      }
      // Cheques still pending clearance haven't actually moved any money
      // yet, so they must not reduce the displayed balance until approved.
      if (item.chequeStatus === "Issued") {
        return sum;
      }
      return sum + Number(item.amount || 0);
    }, 0);

    return requestAmount - totalPaid - totalBankFees;
  }, [transactions, form.requestAmount, totalBankFees]);

  const totalPendingChequeAmount = useMemo(() => {
    return transactions.reduce((sum: number, item: any) => {
      if (item.chequeStatus === "Issued") {
        return sum + Number(item.amount || 0);
      }
      return sum;
    }, 0);
  }, [transactions]);

  const totalPaidAmount = Number(form.paidAmount || 0);

  const ReadOnlyField = ({ label, value }: { label: string; value?: any }) => (
    <div className="space-y-1">
      <div className="text-sm font-medium text-gray-500">{label}</div>

      <div className="min-h-[40px] rounded-md border bg-gray-50 px-3 py-2 text-sm text-gray-800 flex items-center">
        {value || "-"}
      </div>
    </div>
  );

  // ---------------- GST & TDS DEDUCTIONS (reference-only breakdown) ----------------
  const enteredAmount = Number(form.requestAmount || 0);
  const usesBreakdown = ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"]
    .some((field) => form[field] !== undefined && form[field] !== null && form[field] !== "");
  const referenceTotal = money(Number(form.baseAmount || 0) + Number(form.gstAmount || 0));
  const referenceMatches = money(referenceTotal) === money(enteredAmount);

  return (
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-gradient-to-r from-cyan-500 to-cyan-900 text-white text-center py-2 px-14 sm:px-20 rounded-xl text-lg font-semibold shadow-md">
        {id ? "Edit Payment" : "Create Payment"}
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-base font-medium">
          <PageBack />
        </span>
      </div>

      {/* MAIN LAYOUT */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,31fr)_minmax(0,9fr)] gap-8 mt-6">
        {/* LEFT SIDE */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]">
          {/* GENERIC SECTION */}
          <div className="border rounded-2xl p-5 shadow-sm space-y-5 h-fit">
            <h2 className="font-semibold text-gray-700 text-lg">
              Generic Info
            </h2>

            <div>
              <Label>FR Type</Label>

              <Input
                readOnly={isFRLocked || isPaymentLocked}
                className={isFRLocked || isPaymentLocked ? "bg-gray-100" : ""}
                value={form.frType || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    frType: e.target.value,
                  })
                }
              />
            </div>

            <div>
              <Label>Payment Type</Label>

              <select
                disabled={isFRLocked || isPaymentLocked}
                className={`w-full border rounded-md p-2 mt-2 ${
                  isFRLocked || isPaymentLocked
                    ? "bg-gray-100 cursor-not-allowed"
                    : ""
                }`}
                value={form.paymentType || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentType: e.target.value,
                  })
                }
              >
                <option value="">Select</option>

                {paymentTypeList.map((v: any) => (
                  <option key={v._id} value={v.listItem}>
                    {v.listItem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              {id && (
                <div className="mb-4">
                  <Label>Payment To Type</Label>
                  <select
                    className="border p-2 w-full rounded-md mt-2"
                    value={form.paymentToType || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paymentToType: e.target.value,
                        paymentTo: "",
                        paymentToPhoto: null,
                      })
                    }
                  >
                    <option value="">Select</option>
                    <option value="Employee">Employee</option>
                    <option value="Client">Client</option>
                  </select>
                </div>
              )}

              <div>
                <Label>Payment To</Label>
                <PaymentToSearch
                  orgId={orgId}
                  value={form.paymentTo}
                  valuePhoto={form.paymentToPhoto}
                  valueType={id ? (form.paymentToType || "") : ""}
                  restrictType={id ? (form.paymentToType || "") : ""}
                  disabled={!!id && !form.paymentToType}
                  placeholder={!id || form.paymentToType ? "Search Payment To..." : "Select Payment To Type first"}
                  onSelect={(item) =>
                    setForm({ ...form, paymentTo: item.name, paymentToType: item.type, paymentToPhoto: item.photo || null })
                  }
                />
              </div>
            </div>

            <div>
              <Label>State</Label>

              <select
                className="w-full border rounded-md p-2 mt-2"
                value={form.state || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    state: e.target.value,
                  })
                }
              >
                <option value="">Select</option>

                {stateList.map((v: any) => (
                  <option key={v._id} value={v.listItem}>
                    {v.listItem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>Vertical</Label>

              <select
                className="w-full border rounded-md p-2 mt-2"
                value={form.vertical || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    vertical: e.target.value,
                  })
                }
              >
                <option value="">Select</option>

                {verticals.map((v: any) => (
                  <option key={v._id} value={v.listItem}>
                    {v.listItem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>Sub Vertical</Label>

              <select
                className="w-full border rounded-md p-2 mt-2"
                value={form.subVertical || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    subVertical: e.target.value,
                  })
                }
              >
                <option value="">Select</option>

                {subVerticals.map((v: any) => (
                  <option key={v._id} value={v.listItem}>
                    {v.listItem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>Status</Label>

              <select
                disabled={isFRLocked || isPaymentLocked}
                className={`w-full border rounded-md p-2 mt-2 ${
                  isFRLocked || isPaymentLocked
                    ? "bg-gray-100 cursor-not-allowed"
                    : ""
                }`}
                value={form.status || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value,
                  })
                }
              >
                <option value="">Select</option>

                {statusList.map((v: any) => (
                  <option key={v._id} value={v.listItem}>
                    {v.listItem}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>Priority</Label>

              <select
                className="w-full border rounded-md p-2 mt-2"
                value={form.paymentPriority || ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    paymentPriority: e.target.value,
                  })
                }
              >
                <option value="">Select</option>

                {priorityList.map((v: any) => (
                  <option key={v._id} value={v.listItem}>
                    {v.listItem}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* RIGHT CONTENT */}
          <div className="space-y-6">
            {/* PAYMENT DETAILS */}
            <div className="border rounded-2xl p-6 shadow-sm space-y-6">
              <h2 className="text-lg font-semibold text-gray-700">
                Payment Details
              </h2>

              {/* DESCRIPTION */}
              <div>
                <Label>Description</Label>

                <Textarea
                  rows={4}
                  className="mt-2"
                  value={form.description || ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      description: e.target.value,
                    })
                  }
                />
              </div>

              {/* AMOUNTS */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <Label>Request Amount</Label>

                  <div className="mt-2">
                    <AmountToWords
                      readOnly={isFRLocked || isPaymentLocked}
                      amount={String(form.requestAmount || "")}
                      onChange={(val) =>
                        setForm((prev: any) => ({
                          ...prev,
                          requestAmount: val,
                        }))
                      }
                    />
                  </div>
                </div>

                <div>
                  <Label>Request No</Label>

                  <Input
                    readOnly={isFRLocked || isPaymentLocked}
                    className={`mt-2 ${
                      isFRLocked || isPaymentLocked ? "bg-gray-100" : ""
                    }`}
                    value={form.requestNo || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        requestNo: e.target.value,
                      })
                    }
                  />
                </div>

                {/* DOCUMENTS */}
                <div className="md:col-span-2">
                  <Label>Relevant Documents</Label>

                  {docs.length === 0 ? (
                    <p className="text-sm text-slate-500 mt-2">No documents</p>
                  ) : (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {docs.map((doc) => {
                        const isImage = doc.fileType.startsWith("image/");
                        return (
                          <button
                            type="button"
                            key={doc._id}
                            onClick={() => {
                              setPreviewDoc(doc);
                              setPreviewOpen(true);
                              setIsPreviewMaximized(false);
                            }}
                            className="border rounded-md p-2 bg-white flex items-center gap-2 max-w-[200px] text-left hover:border-cyan-500 hover:shadow-sm transition"
                          >
                            {isImage ? (
                              <img
                                src={doc.filePath}
                                alt={doc.fileName}
                                className="h-12 w-12 object-cover rounded"
                              />
                            ) : (
                              <FileText className="h-6 w-6 text-slate-400 flex-shrink-0" />
                            )}
                            <div className="min-w-0 flex flex-col">
                              <span className="text-xs text-slate-700 truncate">
                                {doc.fileName}
                              </span>
                              {doc.invoiceNo && (
                                <span className="text-[10px] text-slate-500 truncate">
                                  Invoice: {doc.invoiceNo}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <Label>Paid Amount</Label>

                  <div className="border rounded-md h-10 px-3 flex items-center bg-gray-100 mt-2 font-medium">
                    ₹ {totalPaidAmount}
                  </div>
                </div>

                <div>
                  <Label>Balance Amount</Label>

                  <div className="border rounded-md h-10 px-3 flex items-center bg-gray-100 mt-2 font-medium">
                    ₹ {balanceAmount}
                  </div>

                  {totalPendingChequeAmount > 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      Includes ₹ {totalPendingChequeAmount} in cheque(s)
                      issued but not yet cleared.
                    </p>
                  )}
                </div>
                {id && (
                  <>
                    <div>
                      <Label>Invoice No.</Label>
                      <Input
                        className="mt-2"
                        value={form.invoiceNo || ""}
                        onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
                        disabled={isPaymentLocked}
                      />
                    </div>

                    <div>
                      <Label>Invoice Date</Label>
                      <Input
                        className="mt-2"
                        type="date"
                        value={form.invoiceDate?.substring(0, 10) || ""}
                        onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
                        disabled={isPaymentLocked}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
                        {/* GST & TDS DEDUCTIONS (edit only) */}
            {id && (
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
                        amount={String(form.baseAmount || "")}
                        onChange={(val) =>
                          setForm((prev: any) => ({
                            ...prev,
                            baseAmount: val,
                          }))
                        }
                      />
                    </div>

                    <div>
                      <Label className="font-bold">GST Amount</Label>

                      <AmountToWords
                        amount={String(form.gstAmount || "")}
                        onChange={(val) =>
                          setForm((prev: any) => ({
                            ...prev,
                            gstAmount: val,
                          }))
                        }
                      />
                    </div>

                    {[
                      ["gstDeduction", "GST Deduction"],
                      ["tdsDeduction", "TDS Deduction"],
                      ["penaltyDeduction", "Penalty Deduction"],
                      ["otherDeduction", "Other Deduction"],
                    ].map(([field, label]) => (
                      <div key={field}>
                        <Label htmlFor={field} className="font-bold">{label}</Label>
                        <Input
                          id={field}
                          type="number"
                          min={0}
                          step="0.01"
                          placeholder="Enter amount manually"
                          value={form[field] ?? ""}
                          onChange={(e) => setForm((prev: any) => ({
                            ...prev,
                            [field]: e.target.value,
                          }))}
                        />
                      </div>
                    ))}

                    <div className="md:col-span-2 rounded-xl border bg-cyan-50 p-4 text-sm space-y-2">
                      <p>Deduction fields are for entry only and do not reduce the request or balance amount.</p>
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
            )}

            {/* TRACKING */}

            {/* TRACKING */}
            <div className="border rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-cyan-700" />

                <h2 className="text-lg font-semibold text-gray-700">
                  Tracking & Approval
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                <div>
                  <div>
                <Label>Requested By</Label>
                <div className="mt-2 flex items-center gap-2">
                  <PersonAvatar name={form.requestedBy} photo={form.requestedByPhoto} />
                  <Input
                    readOnly
                    className="bg-gray-100"
                    value={form.requestedBy || ""}
                  />
                </div>
              </div>
                </div>

                <div>
                  <Label>Request Date</Label>

                  <Input
                    readOnly
                    className="bg-gray-100 mt-2"
                    type="date"
                    value={form.requestedDate?.substring(0, 10) || ""}
                  />
                </div>

                <div>
                  <Label>Due Date</Label>

                  <Input
                    readOnly
                    className="bg-gray-100 mt-2"
                    type="date"
                    value={form.dueDate?.substring(0, 10) || ""}
                  />
                </div>


                <div className="flex items-center gap-3 pt-8">
                  <label className="text-sm font-medium">Approved</label>

                  <div>
                    {form.isApproved ? (
                      <span className="text-green-600">✔</span>
                    ) : (
                      <span className="text-red-600">✖</span>
                    )}
                  </div>
                </div>

                <div>
                <Label>Approved By</Label>
                <div className="mt-2 flex items-center gap-2">
                  <PersonAvatar name={form.approvedBy} photo={form.approvedByPhoto} />
                  <Input
                    readOnly
                    className="bg-gray-100"
                    value={form.approvedBy || ""}
                  />
                </div>
              </div>

                <div>
                  <Label>Approved Date</Label>

                  <Input
                    readOnly
                    className="bg-gray-100 mt-2"
                    type="date"
                    value={form.approvedDate?.substring(0, 10) || ""}
                  />
                </div>

                <div className="flex items-center gap-3 pt-8">
                  <label className="text-sm font-medium">Authorized</label>

                  <div>
                    {form.isAuthorized ? (
                      <span className="text-green-600">✔</span>
                    ) : (
                      <span className="text-red-600">✖</span>
                    )}
                  </div>
                </div>

<div>
                <Label>Authorized By</Label>
                <div className="mt-2 flex items-center gap-2">
                  <PersonAvatar name={form.authorizedBy} photo={form.authorizedByPhoto} />
                  <Input
                    readOnly
                    className="bg-gray-100"
                    value={form.authorizedBy || ""}
                  />
                </div>
              </div>

                <div>
                  <Label>Authorized Date</Label>

                  <Input
                    readOnly
                    className="bg-gray-100 mt-2"
                    type="date"
                    value={form.authorizationDate?.substring(0, 10) || ""}
                  />
                </div>
              </div>
            </div>

            {/* TENDER & WO */}
            <div className="border rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-cyan-700" />

                <h2 className="text-lg font-semibold text-gray-700">
                  Tender & Work Order Info
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <Label>Tender No</Label>

                  <Input
                    className="mt-2"
                    value={form.tenderNo || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tenderNo: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <Label>Tender Name</Label>

                  <Input
                    className="mt-2"
                    value={form.tenderName || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tenderName: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <Label>Work Order No</Label>

                  <Input
                    className="mt-2"
                    value={form.woNo || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        woNo: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <Label>Work Order Title</Label>

                  <Input
                    className="mt-2"
                    value={form.woTitle || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        woTitle: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            </div>

            {id && supportsBankFee && (
              <div className="border rounded-2xl p-6 shadow-sm space-y-6">
                <h2 className="text-lg font-semibold text-gray-700">Bank Fee</h2>

                <div className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <div>
                      <Label>Amount</Label>
                      <div className="mt-2">
                        <AmountToWords
                          amount={bankFeeForm.amount}
                          onChange={(value) =>
                            setBankFeeForm((current) => ({
                              ...current,
                              amount: value,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <Label>Transaction Date</Label>
                      <Input
                        className="mt-2"
                        type="date"
                        value={bankFeeForm.transactionDate}
                        onChange={(e) =>
                          setBankFeeForm((current) => ({
                            ...current,
                            transactionDate: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Transaction Notes</Label>
                    <Textarea
                      className="mt-2 w-full resize-y"
                      rows={2}
                      value={bankFeeForm.notes}
                      onChange={(e) =>
                        setBankFeeForm((current) => ({
                          ...current,
                          notes: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    onClick={handleAddBankFee}
                    disabled={addingBankFee}
                    className="bg-cyan-900 hover:bg-cyan-700"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {addingBankFee ? "Adding..." : "Add Bank Fee"}
                  </Button>
                </div>

                {(form.bankFees || []).length > 0 && (
                  <div className="border rounded-xl overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Amount</TableHead>
                          <TableHead>Transaction Date</TableHead>
                          <TableHead>Notes</TableHead>
                          <TableHead>Added On</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {form.bankFees.map((fee: any) => (
                          <TableRow key={fee._id || fee.createdAt}>
                            <TableCell>₹ {Number(fee.amount || 0).toLocaleString("en-IN")}</TableCell>
                            <TableCell>
                              {fee.transactionDate
                                ? new Date(fee.transactionDate).toLocaleDateString("en-IN")
                                : "-"}
                            </TableCell>
                            <TableCell>{fee.notes || "-"}</TableCell>
                            <TableCell>
                              {fee.createdAt
                                ? new Date(fee.createdAt).toLocaleDateString("en-IN")
                                : "-"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            )}

            {/* TRANSACTIONS */}
            <div className="border rounded-2xl p-6 shadow-sm space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-700">
                  Transactions
                </h2>

                <Button
                  disabled={!isAuthorized || isBalanceZero || isPaymentLocked}
                  onClick={() => setShowTxnForm(!showTxnForm)}
                  className="bg-cyan-900 hover:bg-cyan-700"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Pay
                </Button>
              </div>
              {isBalanceZero && (
                <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg px-4 py-3 text-sm">
                  Full payment already completed. No more transactions allowed.
                </div>
              )}
              {!isAuthorized && (
                <div className="bg-amber-50 text-amber-700 border border-amber-200 rounded-lg px-4 py-3 text-sm">
                  Transactions can be recorded only after authorization.
                </div>
              )}

              {/* TXN FORM */}
              {showTxnForm && (
                <div className="border rounded-xl p-5 bg-gray-50 space-y-5">
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <div>
                      <Label>Amount</Label>
                      <AmountToWords
                        amount={txnForm.amount}
                        onChange={(val) =>
                          setTxnForm({
                            ...txnForm,
                            amount: val,
                          })
                        }
                      />
                    </div>

                    <div>
                      <Label>Transaction Date</Label>

                      <Input
                        type="date"
                        value={txnForm.txnDate || ""}
                        onChange={(e) =>
                          setTxnForm({
                            ...txnForm,
                            txnDate: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div>
                      <Label>Transaction Type</Label>

                      <select
                        className="w-full border rounded-md p-2"
                        value={txnForm.txnType || ""}
                        onChange={(e) =>
                          setTxnForm({
                            ...txnForm,
                            txnType: e.target.value,
                          })
                        }
                      >
                        <option value="">Select</option>

                        {txnTypeList.map((v: any) => (
                          <option key={v._id} value={v.listItem}>
                            {v.listItem}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* CHEQUE-SPECIFIC FIELDS */}
                    {isChequeTxn && (
                      <>
                        <div>
                          <Label>Issued Date</Label>

                          <Input
                            type="date"
                            value={txnForm.issuedDate || ""}
                            onChange={(e) =>
                              setTxnForm({
                                ...txnForm,
                                issuedDate: e.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="flex items-center gap-2 mt-6">
                          <Checkbox
                            id="pd-cheque"
                            checked={!!txnForm.isPDCheque}
                            onCheckedChange={(checked) =>
                              setTxnForm({
                                ...txnForm,
                                isPDCheque: checked === true,
                              })
                            }
                          />
                          <Label htmlFor="pd-cheque" className="cursor-pointer">
                            PD Cheque (Post-Dated)
                          </Label>
                        </div>

                        {txnForm.isPDCheque && (
                          <div className="md:col-span-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg px-4 py-3 text-sm">
                            This cheque will be recorded with status{" "}
                            <strong>Cheque Issued</strong>. The amount will
                            only be added to the Paid total once it is
                            approved as cleared below.
                          </div>
                        )}
                      </>
                    )}

                    <div className="mt-3.5">
                      <PaymentToSearch
                        orgId={orgId}
                        value={txnForm.paidTo}
                        onSelect={(item) => {
                          setTxnForm({
                            ...txnForm,
                            paidTo: item.name,
                          });
                        }}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <Label>Transaction Note</Label>

                      <Textarea
                        rows={3}
                        value={txnForm.txnNote || ""}
                        onChange={(e) =>
                          setTxnForm({
                            ...txnForm,
                            txnNote: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3.5">
                    <Button
                      onClick={closeTxnForm}
                      className="bg-amber-600 hover:bg-amber-500"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleRecordTransaction}
                      className="bg-cyan-900 hover:bg-cyan-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Record
                    </Button>
                  </div>
                </div>
              )}

              {/* TABLE */}
              <div className="border rounded-xl overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Amount</TableHead>
                      <TableHead>Transaction Date</TableHead>
                      <TableHead>Transaction Type</TableHead>
                      {showChequeColumns && (
                        <TableHead>Issued Date</TableHead>
                      )}
                      <TableHead>Paid To</TableHead>
                      <TableHead>Transaction Note</TableHead>
                      {showChequeColumns && (
                        <TableHead>Cheque Status</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {transactions.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={showChequeColumns ? 7 : 5}
                          className="text-center text-gray-500 py-8"
                        >
                          No Transactions Found
                        </TableCell>
                      </TableRow>
                    )}

                    {transactions.map((txn: any) => {
                      const isChequeTransaction =
                        String(txn.txnType || "").trim().toLowerCase() ===
                        "cheque";
                      const isPendingClearance =
                        isChequeTransaction && txn.chequeStatus === "Issued";
                      const isCleared =
                        isChequeTransaction && txn.chequeStatus === "Cleared";

                      return (
                        <TableRow key={txn._id}>
                          <TableCell className="font-medium">
                            ₹ {txn.amount}
                          </TableCell>

                          <TableCell>{txn.txnDate?.substring(0, 10)}</TableCell>

                          <TableCell>{txn.txnType}</TableCell>

                          {showChequeColumns && (
                            <TableCell>
                              {isChequeTransaction && txn.issuedDate
                                ? txn.issuedDate.substring(0, 10)
                                : "-"}
                            </TableCell>
                          )}

                          <TableCell className="max-w-[220px] whitespace-normal break-words">
                            <HoverCard openDelay={150}>
                              <HoverCardTrigger asChild>
                                <span className="block line-clamp-2 cursor-default whitespace-normal break-words">
                                  {txn.paidTo || "-"}
                                </span>
                              </HoverCardTrigger>
                              <HoverCardContent className="w-80 whitespace-pre-wrap break-words text-sm">
                                {txn.paidTo || "-"}
                              </HoverCardContent>
                            </HoverCard>
                          </TableCell>

                          <TableCell className="max-w-[260px] whitespace-normal break-words">
                            <HoverCard openDelay={150}>
                              <HoverCardTrigger asChild>
                                <span className="block line-clamp-2 cursor-default whitespace-normal break-words">
                                  {txn.txnNote || "-"}
                                </span>
                              </HoverCardTrigger>
                              <HoverCardContent className="w-80 whitespace-pre-wrap break-words text-sm">
                                {txn.txnNote || "-"}
                              </HoverCardContent>
                            </HoverCard>
                          </TableCell>

                          {showChequeColumns && (
                            <TableCell>
                              {!isChequeTransaction && (
                                <span className="text-gray-400">-</span>
                              )}

                              {isPendingClearance && (
                                <div className="flex items-center gap-2">
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 text-xs font-medium">
                                    <Clock className="w-3 h-3" />
                                    Issued
                                  </span>

                                  <Button
                                    size="sm"
                                    disabled={clearingChequeId === txn._id}
                                    onClick={() => handleClearCheque(txn._id)}
                                    className="bg-green-600 hover:bg-green-500 h-7 px-2 text-xs"
                                    title="Approve / mark this cheque as cleared"
                                  >
                                    {clearingChequeId === txn._id
                                      ? "Approving..."
                                      : "Approve"}
                                  </Button>
                                </div>
                              )}

                              {isCleared && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 text-xs font-medium">
                                  <BadgeCheck className="w-3 h-3" />
                                  Cleared
                                </span>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* ACTIONS */}
            <div className="sticky bottom-0 z-30 flex justify-end gap-4 border-t bg-white/95 py-3 backdrop-blur">
              <Button
                variant="outline"
                onClick={() => router.push("/payments")}
                 className="bg-orange-700 hover:bg-orange-500 text-white"
              >
                Cancel
              </Button>

              <Button
               className="bg-cyan-900 hover:bg-cyan-700"
                disabled={isPaymentLocked}
                onClick={handleSubmit}

              >
                {id ? "Update" : "Create"}
              </Button>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE NOTES */}
        <div className="min-w-0 w-full border rounded-2xl shadow-sm overflow-hidden bg-white [&_textarea]:w-full [&_textarea]:resize-y">
          <div className="p-4">
            <Notes entityType="PAYMENT" entityId={id || ""} />
          </div>
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent
          className={
            isPreviewMaximized
              ? "sm:max-w-[95vw] max-w-[95vw] w-[95vw] h-[90vh] overflow-y-auto"
              : "sm:max-w-4xl max-w-4xl"
          }
        >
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
                {isPreviewMaximized ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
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
              {previewDoc &&
                !previewDoc.fileType.startsWith("image/") &&
                previewDoc.fileType !== "application/pdf" && (
                  <div className="flex flex-col items-center justify-center gap-3 py-12">
                    <FileText className="h-16 w-16 text-slate-300" />
                    <p className="text-sm text-slate-600">
                      Inline preview is not available for this file type.
                    </p>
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

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => previewDoc && downloadDocument(previewDoc)}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Download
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
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}