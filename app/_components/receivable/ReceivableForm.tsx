"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import PageBack from "@/app/_components/PageBack";
import { useEffect, useState, useMemo, useRef } from "react";
import { hasBreakdown, manualReceivableAmount, validMoney, amountsChanged } from "@/lib/receivableCalculation";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import UserSearch from "@/app/_components/searches/UserSearch";
import ClientSearch from "@/app/_components/searches/ClientSearch";
import WorkOrderSearch from "@/app/_components/searches/WorkOrderSearch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

import AmountToWords from "../AmountToWords";
import Notes from "../Notes";
import { useFormDraftGuard } from "../NavigationGuard";

import { FileText, MapPinned, Briefcase, IndianRupee, Percent } from "lucide-react";

export default function ReceivableForm({ id }: { id?: string }) {
  const router = useRouter();
  const saving = useRef(false);

  const { data: session } = useSession();
  const orgId = session?.user?.orgId ?? "";

  const [form, setForm] = useState<any>({});
  const [original, setOriginal] = useState<any>(null);
  const financialChange = !original || amountsChanged(form, original);
  const enteredAmount = manualReceivableAmount(form);
  const calculatedAmount = enteredAmount;
  const usesBreakdown = hasBreakdown(form);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [showReceiveForm, setShowReceiveForm] = useState(false);
  const [isOldEntry, setIsOldEntry] = useState(false);

  // ---------------- UNSAVED DETAILS / DRAFT (create mode only) ----------------
  // In create mode the form starts empty, so any filled value is typed by the person.
  const hasEnteredDetails = Object.values(form).some(
    (value) => value !== "" && value !== null && value !== undefined && value !== false,
  );

  const { guardedPush, discardDraft } = useFormDraftGuard({
    module: "receivable",
    enabled: !id,
    values: { form, isOldEntry },
    isDirty: hasEnteredDetails,
    onRestore: (draft: { form?: any; isOldEntry?: boolean }) => {
      setForm(draft?.form || {});
      setIsOldEntry(!!draft?.isOldEntry);
    },
    onClear: () => {
      setForm({});
      setIsOldEntry(false);
    },
  });

  const [verticals, setVerticals] = useState<any[]>([]);
  const [subVerticals, setSubVerticals] = useState<any[]>([]);
  const [statusList, setStatusList] = useState<any[]>([]);
  const [stateList, setStateList] = useState<any[]>([]);
  const [receivableTypeList, setReceivableTypeList] = useState<any[]>([]);
  const [transactionTypeList, setTransactionTypeList] = useState<any[]>([]);

  const [transactionForm, setTransactionForm] = useState({
    amount: "",
    txnDate: "",
    txnType: "",
    paidTo: "",
    txnNote: "",
  });

  const fetchList = async (listName: string) => {
    const res = await fetch(
      `/api/system-list?listName=${listName}&orgId=${orgId}`,
    );

    const data = await res.json();

    return data?.data || [];
  };

  useEffect(() => {
    if (!session?.user?.orgId) return;

    fetchList("VERTICAL").then(setVerticals);
    fetchList("Receivable Status").then(setStatusList);
    fetchList("State").then(setStateList);
    fetchList("Receivable Type").then(setReceivableTypeList);
    fetchList("Transaction Type").then(setTransactionTypeList);
  }, [session]);

  useEffect(() => {
    if (!form?.vertical) return;

    fetchList(form.vertical).then(setSubVerticals);
  }, [form.vertical]);

  useEffect(() => {
    if (!id) return;

    fetch(`/api/receivable/${id}`)
      .then((res) => res.json())
      .then((data) => {
        setForm({ ...data, enteredReceivableAmount: data?.enteredReceivableAmount ?? data?.receivableAmount ?? "" });
        setOriginal(data || {});
        if (data?.paymentFrom) {
          setTransactionForm((prev) => ({
            ...prev,
            paidTo: data.paymentFrom,
          }));
        }
      });

    fetch(`/api/transaction?entityType=RECEIVABLE&entityId=${id}`)
      .then((res) => res.json())
      .then((data) => {
        setTransactions(data?.data || []);
      });
  }, [id]);

const handleSubmit = async () => {
    if (!form.type) {
      alert("Type is required");
      return;
    }

    if (!form.description || !form.description.trim()) {
      alert("Description is required");
      return;
    }

    if (!Number.isFinite(calculatedAmount) || calculatedAmount < 0 || enteredAmount <= 0) {
      alert("Receivable Amount is required");
      return;
    }

    if (!form.vertical) {
      alert("Vertical is required");
      return;
    }

    if (!form.subVertical) {
      alert("Sub Vertical is required");
      return;
    }

    if (!form.paymentFrom || !form.paymentFrom.trim()) {
      alert("Payment From is required");
      return;
    }

    if (!form.status) {
      alert("Status is required");
      return;
    }

    for (const field of ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"]) {
      if (form[field] != null && !validMoney(form[field])) {
        alert("Enter non-negative amounts with at most two decimal places");
        return;
      }
    }

    const method = id ? "PUT" : "POST";
    const url = id ? `/api/receivable/${id}` : `/api/receivable`;

    if (saving.current) return;
    saving.current = true;
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          enteredReceivableAmount: form.enteredReceivableAmount ?? form.receivableAmount,
          orgId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to save receivable");
      }

      // A new receivable now exists, so any saved draft is no longer needed.
      if (!id) discardDraft();

      router.push("/receivables");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    } finally {
      saving.current = false;
    }
  };

  const saveTransaction = async () => {
    const txnAmount = Number(transactionForm.amount || 0);
    const balanceAmount = Number(form.balanceReceivableAmount || 0);

    if (!validMoney(transactionForm.amount) || txnAmount <= 0) {
      alert("Please enter a valid amount");
      return;
    }

    if (txnAmount > balanceAmount) {
      alert("Transaction amount cannot exceed Balance Amount");
      return;
    }

    if (!transactionForm.txnDate) {
      alert("Please select a transaction date");
      return;
    }

    if (!transactionForm.paidTo || !transactionForm.paidTo.trim()) {
      alert("Please enter who paid (Paid To)");
      return;
    }

    if (saving.current) return;
    saving.current = true;
    try {
      const res = await fetch("/api/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...transactionForm,
          amount: txnAmount,
          entityId: id,
          entityType: "RECEIVABLE",
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to save transaction");
      }

      const txnRes = await fetch(
        `/api/transaction?entityType=RECEIVABLE&entityId=${id}`,
      );

      const txnData = await txnRes.json();

      const savedRes = await fetch(`/api/receivable/${id}`);
      if (!savedRes.ok) throw new Error("Receipt saved. Reload to see the updated balance.");
      const saved = await savedRes.json();
      setOriginal(saved);
      setForm((prev: any) => ({ ...prev, receivedAmount: saved.receivedAmount,
        balanceReceivableAmount: saved.balanceReceivableAmount, status: saved.status, updatedAt: saved.updatedAt }));
      setTransactions(txnData?.data || []);
      setShowReceiveForm(false);

      setTransactionForm({
        amount: "",
        txnDate: "",
        txnType: "",
        paidTo: "",
        txnNote: "",
      });
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    } finally {
      saving.current = false;
    }
  };

  const totalReceived = useMemo(() => {
    return transactions.reduce(
      (sum: number, item: any) => sum + Number(item.amount || 0),
      0,
    );
  }, [transactions]);

  const balanceAmount = useMemo(() => {
    if (!financialChange && original) return Number(form.balanceReceivableAmount || 0);
    return (Math.round(calculatedAmount * 100) - Math.round(Number(form.receivedAmount ?? totalReceived) * 100)) / 100;
  }, [calculatedAmount, form.receivedAmount, totalReceived, financialChange, original, form.balanceReceivableAmount]);

  const isEditable = !id || balanceAmount > 0;

  const referenceTotal = Math.round((Number(form.baseAmount || 0) + Number(form.gstAmount || 0)) * 100) / 100;
  const referenceMatches = Math.round(referenceTotal * 100) === Math.round(enteredAmount * 100);

  return (
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      <div className="sticky top-0 z-30 bg-gradient-to-r from-cyan-500 to-cyan-900 text-white text-center py-2 px-14 sm:px-20 rounded-xl text-lg font-semibold shadow-md">
        {id ? "Edit Receivable" : "Create Receivable"}
        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-base font-medium">
          <PageBack />
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[7fr_3fr] gap-6">
        {/* LEFT SIDE */}
        <div className="space-y-6">
          {/* BASIC INFORMATION */}
          <Card className="overflow-hidden border-0 shadow-lg rounded-2xl">
            <CardHeader className="py-3 px-5 border-b bg-white">
            <CardTitle className="flex items-center gap-2">
              <div className="h-6 w-1.5 rounded-full bg-cyan-500" />
              <FileText className="h-5 w-5" />
              <span className="text-sm font-bold text-slate-800 tracking-wide uppercase">
              Basic Information
              </span>
            </CardTitle>
          </CardHeader>

            <CardContent className="p-6 bg-slate-50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="font-bold">Type</Label>

                  <select
                    className="w-full border rounded-md p-2"
                    value={form.type || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        type: e.target.value,
                      })
                    }
                  >
                    <option value="">Select</option>

                    {receivableTypeList.map((v: any) => (
                      <option key={v._id} value={v.listItem}>
                        {v.listItem}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                <Label className="font-bold">Payment From</Label>
                <ClientSearch
                  orgId={orgId}
                  value={form.paymentFrom}
                  onSelect={(client) =>
                    setForm({ ...form, paymentFrom: client.client })
                  }
                />
              </div>

                <div className="md:col-span-2">
                  <Label className="font-bold">Description</Label>

                  <Textarea
                    rows={4}
                    value={form.description || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        description: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <Label className="font-bold">Receivable Amount</Label>

                  <AmountToWords
                    amount={String(form.enteredReceivableAmount ?? form.receivableAmount ?? "")}
                    onChange={(val) =>
                      setForm((prev: any) => ({
                        ...prev,
                        enteredReceivableAmount: val,
                      }))
                    }
                  />
                </div>

                <div>
                  <Label className="font-bold">State</Label>

                  <select
                    className="w-full border rounded-md p-2"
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
                <Label className="font-bold">Owner</Label>
                <UserSearch
                  orgId={orgId}
                  value={form.owner}
                  valuePhoto={form.ownerPhoto}
                  onSelect={(user) =>
                    setForm({ ...form, owner: user.employeeName, ownerPhoto: user.photo || null })
                  }
                />
              </div>

                <div>
                  <Label className="font-bold">Due Date</Label>

                  <Input
                    type="date"
                    value={form.dueDate || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        dueDate: e.target.value,
                      })
                    }
                  />
                </div>

                {id && (
                  <>
                    <div>
                      <Label className="font-bold">Received Amount</Label>

                      <div className="border rounded-md h-10 px-3 flex items-center bg-gray-100 mt-2 font-medium">
                        <IndianRupee className="h-4 w-4 mr-1" />
                        {totalReceived.toLocaleString("en-IN")}
                      </div>
                    </div>

                    <div>
                      <Label className="font-bold">Balance Amount</Label>

                      <div className="border rounded-md h-10 px-3 flex items-center bg-gray-100 mt-2 font-medium">
                        <IndianRupee className="h-4 w-4 mr-1" />
                        {balanceAmount.toLocaleString("en-IN")}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>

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
              <p className="text-sm text-slate-600 mb-4">Base + GST is compared with the entered Receivable Amount. Penalty reduces only Balance; Receivable Amount stays unchanged. GST, TDS and Other deductions are saved for information only.</p>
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
                  <p>Deduction fields are for entry only and do not reduce the receivable or balance.</p>
                  <p className="font-semibold">Receivable Amount: {calculatedAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                  <p>Balance = Receivable - Received</p>
                  <p>Balance: {balanceAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                </div>

                {usesBreakdown && (
                  <div className="md:col-span-2 rounded-xl border bg-white p-4 text-sm space-y-2">
                    <p className="font-semibold">Reference comparison only</p>
                    <p>Base + GST: {referenceTotal.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                    <p>Entered Receivable Amount: {enteredAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })}</p>
                    <p className={referenceMatches ? "text-emerald-700" : "text-amber-700"}>
                      {referenceMatches ? "Amounts match." : "Amounts do not match. This is informational and does not block saving."}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* AREA & CLASSIFICATION */}
          <Card className="overflow-hidden border-0 shadow-lg rounded-2xl">
            <CardHeader className="py-3 px-5 border-b bg-white">
            <CardTitle className="flex items-center gap-2">
              <div className="h-6 w-1.5 rounded-full bg-emerald-500" />
              <MapPinned className="h-5 w-5" />
                <span className="text-sm font-bold text-slate-800 tracking-wide uppercase">Area & Classification</span>
              
            </CardTitle>
          </CardHeader>

            <CardContent className="p-6 bg-slate-50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="font-bold">Vertical</Label>

                  <select
                    className="w-full border rounded-md p-2"
                    value={form.vertical || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        vertical: e.target.value,
                        subVertical: "",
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
                  <Label className="font-bold">Sub Vertical</Label>

                  <select
                    className="w-full border rounded-md p-2"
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
                  <Label className="font-bold">Status</Label>

                  <select
                    className="w-full border rounded-md p-2"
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
                  <Label className="font-bold">Invoice No</Label>

                  <Input
                    value={form.invoiceNo || ""}
                    className="h-11 rounded-xl border-slate-300 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-200"
                    onChange={(e) =>
                      setForm({
                        ...form,
                        invoiceNo: e.target.value,
                      })
                    }
                  />
                </div>

                <div>
                  <Label className="font-bold">Invoice Date</Label>
                  <Input
                    type="date"
                    value={form.invoiceDate?.substring(0, 10) || ""}
                    className="h-11 rounded-xl border-slate-300 focus:border-cyan-600 focus:ring-2 focus:ring-cyan-200"
                    onChange={(e) =>
                      setForm({
                        ...form,
                        invoiceDate: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {!id && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant={isOldEntry ? "default" : "outline"}
                aria-pressed={isOldEntry}
                onClick={() => setIsOldEntry((current) => !current)}
                className={
                  isOldEntry
                    ? "bg-cyan-900 hover:bg-cyan-700"
                    : "border-cyan-900 text-cyan-900 hover:bg-cyan-50"
                }
              >
                Old Enteries
              </Button>
            </div>
          )}

          {/* TENDER & WORK ORDER */}
          <Card className="overflow-hidden border-0 shadow-lg rounded-2xl">
            <CardHeader className="py-3 px-5 border-b bg-white">
            <CardTitle className="flex items-center gap-2">
              <div className="h-6 w-1.5 rounded-full bg-violet-500" />
              <Briefcase className="h-5 w-5" />
                <span className="text-sm font-bold text-slate-800 tracking-wide uppercase">Tender / Work Order</span>
              
            </CardTitle>
          </CardHeader>

            <CardContent className="p-6 bg-slate-50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="relative">
                  <Label className="font-bold">Tender No</Label>

                  <Input
                    value={form.tenderNo || ""}
                    className={isOldEntry ? "" : "bg-muted"}
                    readOnly={!isOldEntry}
                    onChange={(e) =>
                      setForm({ ...form, tenderNo: e.target.value })
                    }
                  />
                </div>

                <div>
                  <Label className="font-bold">Tender Description</Label>

                  <Input
                    readOnly={!isOldEntry}
                    className={
                      isOldEntry
                        ? "rounded-xl"
                        : "bg-slate-100 border-slate-200 rounded-xl"
                    }
                    value={form.tenderDesc || ""}
                    onChange={(e) =>
                      setForm({ ...form, tenderDesc: e.target.value })
                    }
                  />
                </div>

                <div>
                <Label className="font-bold">Work Order No</Label>
                {isOldEntry ? (
                  <Input
                    value={form.woNo || ""}
                    onChange={(e) =>
                      setForm({ ...form, woNo: e.target.value })
                    }
                  />
                ) : (
                  <WorkOrderSearch
                    orgId={orgId}
                    value={form.woNo}
                    onSelect={(wo) => {
                      setForm({
                        ...form,
                        woNo: wo.woNo,
                        woTitle: wo.woTitle,
                        tenderNo: wo.tenderNo || form.tenderNo,
                        tenderName: wo.tenderDesc || form.tenderName || "",
                      });
                    }}
                  />
                )}
              </div>

                <div>
                  <Label className="font-bold">Work Order Title</Label>

                  <Input
                    readOnly={!isOldEntry}
                    className={
                      isOldEntry
                        ? "rounded-xl"
                        : "bg-slate-100 border-slate-200 rounded-xl"
                    }
                    value={form.woTitle || ""}
                    onChange={(e) =>
                      setForm({ ...form, woTitle: e.target.value })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* TRANSACTIONS - Edit mode only */}
          {id && (
            <Card className="overflow-hidden border-0 shadow-lg rounded-2xl">
              <CardHeader className="bg-gradient-to-r from-violet-500 to-violet-300 text-white py-4">
                <CardTitle className="flex items-center gap-2">
                  <IndianRupee className="h-5 w-5" />
                  Transactions
                </CardTitle>
              </CardHeader>

              <CardContent className="p-6 bg-slate-50 space-y-6">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-sm text-gray-600">Received: </span>
                    <span className="font-semibold">
                      ₹{totalReceived.toLocaleString("en-IN")}
                    </span>
                    <span className="text-sm text-gray-600 ml-4">Balance: </span>
                    <span className="font-semibold">
                      ₹{balanceAmount.toLocaleString("en-IN")}
                    </span>
                  </div>

                  {isEditable && (
                    <Button
                      size="sm"
                      className="bg-cyan-900 hover:bg-cyan-700"
                      onClick={() => setShowReceiveForm(true)}
                    >
                      + Receive
                    </Button>
                  )}
                </div>

                {showReceiveForm && (
                  <div className="border rounded-xl p-5 bg-gray-50 space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <Label className="font-bold">Amount</Label>

                        <AmountToWords
                          amount={transactionForm.amount}
                          onChange={(val) =>
                            setTransactionForm({
                              ...transactionForm,
                              amount: val,
                            })
                          }
                        />
                      </div>

                      <div>
                        <Label className="font-bold">Transaction Date</Label>

                        <Input
                          type="date"
                          value={transactionForm.txnDate}
                          onChange={(e) =>
                            setTransactionForm({
                              ...transactionForm,
                              txnDate: e.target.value,
                            })
                          }
                        />
                      </div>

                      <div>
                        <Label className="font-bold">Transaction Type</Label>

                        <select
                          className="w-full border rounded-md p-2"
                          value={transactionForm.txnType}
                          onChange={(e) =>
                            setTransactionForm({
                              ...transactionForm,
                              txnType: e.target.value,
                            })
                          }
                        >
                          <option value="">Select</option>

                          {transactionTypeList.map((item) => (
                            <option key={item._id} value={item.listItem}>
                              {item.listItem}
                            </option>
                          ))}
                        </select>
                       </div>

                     {/*  <div>
                         <Label className="font-bold">Paid To</Label>

                         <Input
                           value={transactionForm.paidTo}
                           onChange={(e) =>
                             setTransactionForm({
                               ...transactionForm,
                               paidTo: e.target.value,
                             })
                           }
                           placeholder="Enter payer name"
                         />
                       </div> */}

                       <div className="md:col-span-2">
                        <Label className="font-bold">Transaction Note</Label>

                        <Textarea
                          rows={3}
                          value={transactionForm.txnNote}
                          onChange={(e) =>
                            setTransactionForm({
                              ...transactionForm,
                              txnNote: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-3">
                      <Button
                        variant="outline"
                        onClick={() => setShowReceiveForm(false)}
                      >
                        Cancel
                      </Button>

                      <Button
                        onClick={saveTransaction}
                        className="bg-cyan-900 hover:bg-cyan-700"
                      >
                        Save Transaction
                      </Button>
                    </div>
                  </div>
                )}

                <div className="border rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="p-3 text-left">Amount</th>
                        <th className="p-3 text-left">Transaction Date</th>
                        <th className="p-3 text-left">Transaction Type</th>
                        <th className="p-3 text-left">Transaction Note</th>
                      </tr>
                    </thead>

                    <tbody>
                      {transactions.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="p-4 text-center text-muted-foreground"
                          >
                            No Transactions Found
                          </td>
                        </tr>
                      ) : (
                        transactions.map((txn: any) => (
                          <tr
                            key={txn._id}
                            className="border-t hover:bg-muted/30"
                          >
                            <td className="p-3">
                              ₹{Number(txn.amount).toLocaleString("en-IN")}
                            </td>

                            <td className="p-3">
                              {txn.txnDate?.substring(0, 10)}
                            </td>

                            <td className="p-3">{txn.txnType}</td>

                            <td className="p-3">{txn.txnNote}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* ACTIONS */}
          <div className="sticky bottom-0 z-30 flex justify-end gap-4 border-t bg-white/95 py-3 backdrop-blur">
            <Button
              variant="outline"
              onClick={() => guardedPush("/receivables")}
              className="bg-orange-700 hover:bg-orange-500 text-white"
            >
              Cancel
            </Button>

            <Button
              className="bg-cyan-900 hover:bg-cyan-700 hover:text-black"
              onClick={handleSubmit}
            >
              {id ? "Update Receivable" : "Create Receivable"}
            </Button>
          </div>
        </div>

        {/* RIGHT SIDE NOTES */}
        <div className="border rounded-2xl shadow-sm overflow-hidden bg-white">
          <div className="p-4">
            <Notes
              user={session?.user}
              entityType="RECEIVABLE"
              entityId={id || ""}
            />
          </div>
        </div>
      </div>
    </div>
  );
}