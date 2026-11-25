"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { FormSelect } from "@/components/ui/form-select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import PageHeader from "@/app/_components/PageHeader";
import AmountToWords from "@/app/_components/AmountToWords";
import { useSession } from "next-auth/react";
import TenderSearchCBx from "@/app/_components/searches/TenderSearchCB";
import WorkOrderSearch from "@/app/_components/searches/WorkOrderSearch";
import PaymentToSearch from "@/app/_components/searches/PaymentToSearch";
import { Upload, FileText, Image as ImageIcon, Percent } from "lucide-react";
import { validMoney, money } from "@/lib/receivableCalculation";
import VendorFields from "@/app/_components/VendorFields";
import { VENDOR_TYPE, cleanVendorBank, validateVendorBank } from "@/lib/vendorBank";
import { useFormDraftGuard } from "@/app/_components/NavigationGuard";

type ListItem = {
  _id: string;
  listItem: string;
};

type FRForm = {
  description: string;
  amount: string;
  state: string;
  frType: string;
  paymentType: string;
  vertical: string;
  subVertical: string;
  paymentTo: string;
  paymentToId: string;
  paymentToType: string;
  paymentToPhoto: string | null;
  paymentPriority: string;
  dueDate: string;
  invoiceNo: string;
  invoiceDate: string;
  tenderNo: string;
  tenderDesc: string;
  tenderName: string;
  woNo: string;
  woTitle: string;
  requestedBy: string;
  requestedById: string | null;
  requestedByPhoto: string | null;
  orgId: string;
   baseAmount: string;
  gstAmount: string;
  gstDeduction: string;
  tdsDeduction: string;
  penaltyDeduction: string;
  otherDeduction: string;
  vendorBankName: string;
  vendorAccountNo: string;
  vendorBranchName: string;
  vendorIfsc: string;
};

// A blank form - used for the initial state and for "Clear Fields".
const EMPTY_FR_FORM: FRForm = {
  description: "",
  amount: "",
  state: "",
  frType: "",
  paymentType: "",
  vertical: "",
  subVertical: "",
  paymentTo: "",
  paymentToId: "",
  paymentToType: "",
  paymentToPhoto: null,
  paymentPriority: "",
  dueDate: "",
  invoiceNo: "",
  invoiceDate: "",
  tenderNo: "",
  tenderName: "",
  tenderDesc: "",
  woNo: "",
  woTitle: "",
  requestedBy: "",
  requestedById: null,
  requestedByPhoto: null,
  orgId: "",
  baseAmount: "",
  gstAmount: "",
  gstDeduction: "",
  tdsDeduction: "",
  penaltyDeduction: "",
  otherDeduction: "",
  vendorBankName: "",
  vendorAccountNo: "",
  vendorBranchName: "",
  vendorIfsc: "",
};

// Filled in automatically when the page opens - not typed by the person, so they
// neither count as "unsaved details" nor go into a draft.
const FR_AUTO_FILLED_KEYS = ["orgId", "requestedBy", "requestedById", "requestedByPhoto"] as const;

function enteredFrValues(form: FRForm): Partial<FRForm> {
  const entered: Partial<FRForm> = { ...form };
  for (const key of FR_AUTO_FILLED_KEYS) delete entered[key];
  return entered;
}

async function safeJson(res: Response, fallback: unknown = null): Promise<unknown> {
  try {
    const text = await res.text();
    if (!text) return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

export default function CreateFR() {
  const router = useRouter();
  const { data: session } = useSession();

  const orgId = session?.user?.orgId || "";
  const employeeName = session?.user?.employeeName || "";
  const phone = session?.user?.username || "";

  const [form, setForm] = useState<FRForm>({ ...EMPTY_FR_FORM });

  const [files, setFiles] = useState<{ file: File; invoiceNo: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // ---------------- UNSAVED DETAILS / DRAFT ----------------
  const enteredValues = enteredFrValues(form);
  const hasEnteredDetails = (Object.keys(enteredValues) as Array<keyof FRForm>).some(
    (key) => enteredValues[key] !== EMPTY_FR_FORM[key],
  );

  const { guardedPush, discardDraft } = useFormDraftGuard({
    module: "fund-request",
    values: enteredValues,
    isDirty: hasEnteredDetails || files.length > 0,
    hasFiles: files.length > 0,
    onRestore: (draft: Partial<FRForm>) => setForm((f) => ({ ...f, ...draft })),
    onClear: () => {
      // Keep the auto-filled requester details; empty everything else.
      setForm((f) => ({
        ...EMPTY_FR_FORM,
        orgId: f.orgId,
        requestedBy: f.requestedBy,
        requestedById: f.requestedById,
        requestedByPhoto: f.requestedByPhoto,
      }));
      setFiles([]);
    },
  });

  const [lists, setLists] = useState<Record<string, ListItem[]>>({
    vertical: [],
    priority: [],
    state: [],
    paymentType: [],
    frType: [],
  });

  const [subVerticals, setSubVerticals] = useState<ListItem[]>([]);

  const normalizeList = (data: unknown): ListItem[] => {
    if (!data || typeof data !== "object") return [];
    if (Array.isArray(data)) return data;

    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      if (Array.isArray(obj.data[0])) return obj.data[0] as ListItem[];
      return obj.data as ListItem[];
    }

    return [];
  };

  // ---------------- FETCH LISTS ----------------
  const fetchList = async (name: string, orgId: string) => {
    const res = await fetch(
      `/api/system-list?listName=${encodeURIComponent(name)}&orgId=${orgId}`,
    );

    if (!res.ok) {
      console.error("Failed to fetch list:", name, res.status);
      return [];
    }

    const data = await safeJson(res, { data: [] });

    return normalizeList(data);
  };

  useEffect(() => {
    if (!orgId) return;

    const init = async () => {
      let employee: unknown = null;

      if (phone) {
        const res = await fetch(
          `/api/employee/by-phone?phone=${phone}&orgId=${orgId}`,
        );

        if (res.ok) employee = await safeJson(res, {});
      }

      const [v, p, s, pt, ft] = await Promise.all([
        fetchList("VERTICAL", orgId),
        fetchList("Priority", orgId),
        fetchList("State", orgId),
        fetchList("Payment Type", orgId),
        fetchList("FR Type", orgId),
      ]);

      setLists({
        vertical: v,
        priority: p,
        state: s,
        paymentType: pt,
        frType: ft,
      });

      setForm((f) => ({
        ...f,
        orgId,
        requestedBy: (employee as { data?: { name?: string } } | null)?.data?.name || employeeName,
        requestedById: (employee as { data?: { _id?: string } } | null)?.data?._id || null,
        requestedByPhoto: (employee as { data?: { photo?: string } } | null)?.data?.photo || null,
      }));
    };

    init();
  }, [orgId]);

  // ---------------- SUB VERTICAL ----------------
  useEffect(() => {
    if (!form.vertical) return;

    fetchList(form.vertical, form.orgId).then(setSubVerticals);
  }, [form.vertical, form.orgId]);

  // ---------------- SUBMIT ----------------
  const handleSubmit = async () => {
    if (submitting) return;
    if (!form.description.trim()) {
      alert("Description is required");
      return;
    }

    if (!form.frType) {
      alert("FR Type is required");
      return;
    }

    if (!form.paymentType) {
      alert("Payment Type is required");
      return;
    }

    if (!form.amount || isNaN(Number(form.amount))) {
      alert("Valid Amount is required");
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

    if (!form.paymentTo.trim()) {
      alert(form.paymentToType === VENDOR_TYPE ? "Vendor Name is required" : "Payment To is required");
      return;
    }

    if (form.paymentToType === VENDOR_TYPE) {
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

    if (!form.state) {
      alert("State is required");
      return;
    }

    if (
      (form.paymentType === "EMD" || form.paymentType === "BG") &&
      (!form.tenderNo || !form.tenderDesc)
    ) {
      alert("Tender No and Tender Description are mandatory");
      return;
    }
    for (const field of ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"] as const) {
      const value = form[field];
      if (value !== undefined && value !== null && value !== "" && !validMoney(value)) {
        alert("Enter non-negative amounts with at most two decimal places");
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
      };

      const res = await fetch("/api/fund-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = (await safeJson(res, {})) as { message?: string };
        throw new Error(data.message || "Failed to create fund request");
      }

      // The fund request now exists, so any saved draft is no longer needed.
      discardDraft();

      const createdFR = (await res.json()) as { data?: { frNo?: string; _id?: string } };
      const frNo = createdFR.data?.frNo;

      if (frNo && files.length > 0) {
        setUploading(true);

        const failures: string[] = [];
        for (const { file, invoiceNo } of files) {
          try {
            const formData = new FormData();
            formData.append("file", file);
            formData.append("requestNo", frNo);
            formData.append("invoiceNo", invoiceNo);
            const upload = await fetch("/api/fund-request/upload", { method: "POST", body: formData });
            if (!upload.ok) {
              const error = await safeJson(upload, {}) as { message?: string };
              throw new Error(error.message || "Upload failed");
            }
          } catch (error) { failures.push(`${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`); }
        }
        if (failures.length) {
          alert(`Fund request ${frNo} was created, but these documents were not uploaded:\n${failures.join("\n")}\nUpload smaller files from the request's Documents section.`);
          router.push(createdFR.data?._id ? `/fund-request/${createdFR.data._id}` : "/fund-request");
          return;
        }

        setUploading(false);
      }

      router.push("/fund-request");
    } catch (err: any) {
      console.error(err);
      alert(err.message || "Something went wrong");
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

   // ---------------- GST & TDS DEDUCTIONS (reference-only breakdown) ----------------
  const enteredAmount = Number(form.amount || 0);
  const usesBreakdown = (["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"] as const)
    .some((field) => form[field] !== undefined && form[field] !== null && form[field] !== "");
  const referenceTotal = money(Number(form.baseAmount || 0) + Number(form.gstAmount || 0));
  const referenceMatches = money(referenceTotal) === money(enteredAmount);

  // ---------------- UI ----------------
  return (
    <div className="p-4 space-y-4">
      <PageHeader title="Create Fund Request" />

      <div className="grid grid-cols-1 gap-4 p-3 sm:p-4 md:grid-cols-2">
        {/* DESCRIPTION */}
        <div className="md:col-span-2">
          <FormField label="Description" required>
            <Textarea
              value={form.description}
              onChange={(e) =>
                setForm({
                  ...form,
                  description: e.target.value,
                })
              }
              className="min-h-[100px]"
            />
          </FormField>
        </div>

        {/* FR TYPE */}
        <FormSelect
          label="FR Type"
          value={form.frType}
          onValueChange={(value) =>
            setForm({
              ...form,
              frType: value,
            })
          }
          options={lists.frType.map((f) => ({ value: f.listItem, label: f.listItem }))}
          placeholder="Select"
        />

        {/* PAYMENT TYPE */}
        <FormSelect
          label="Payment Type"
          value={form.paymentType}
          onValueChange={(value) =>
            setForm({
              ...form,
              paymentType: value,
            })
          }
          options={lists.paymentType.map((p) => ({ value: p.listItem, label: p.listItem }))}
          placeholder="Select"
        />

        {/* TENDER DETAILS */}
        {(form.paymentType === "EMD" ||
          form.paymentType === "BG" ||
          form.paymentType === "Document Fee" ||
          form.paymentType === "Transaction Fee" ||
          form.paymentType === "Corpus Fund") && (
          <>
            {/* TENDER NO SEARCH */}
            <div>
              <FormField label="Tender No" required>
                <TenderSearchCBx
                  orgId={orgId}
                  value={form.tenderNo}
                  onSelect={(tender) =>
                    setForm({
                      ...form,
                      tenderNo: tender.tenderNo,
                      tenderDesc: tender.description || "",
                    })
                  }
                />
              </FormField>
            </div>

            {/* TENDER TITLE */}
            <div>
              <FormField label="Tender Description" required>
                <Input
                  required
                  readOnly
                  value={form.tenderDesc}
                  className="bg-gray-50"
                />
              </FormField>
            </div>
          </>
        )}

        {/* WORK ORDER */}
        {form.frType === "Project" && (
          <>
            {/* WORK ORDER NO */}
            <div>
              <FormField label="Work Order No">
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
              </FormField>
            </div>

            {/* WORK ORDER TITLE */}
            <div>
              <FormField label="Work Order Title">
                <Input
                  value={form.woTitle}
                  onChange={(e) =>
                    setForm({ ...form, woTitle: e.target.value })
                  }
                />
              </FormField>
            </div>
          </>
        )}
        {/* AMOUNT */}
        <FormField label="Request Amount" required>
          <AmountToWords
            amount={form.amount}
            onChange={(val) =>
              setForm({
                ...form,
                amount: val,
              })
            }
          />
        </FormField>

        {/* STATE */}
        <FormSelect
          label="State"
          value={form.state}
          onValueChange={(value) =>
            setForm({
              ...form,
              state: value,
            })
          }
          options={lists.state.map((s) => ({ value: s.listItem, label: s.listItem }))}
          placeholder="Select"
        />
                {/* GST & TDS DEDUCTIONS */}
        <div className="md:col-span-2">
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
                    amount={String(form.gstAmount || "")}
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
                      value={form[field] ?? ""}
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
        </div>

        {/* DOCUMENTS */}
        <div className="md:col-span-2">
          <FormField label="Documents">
            <div className="border rounded-lg p-4 bg-gray-50 space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Upload className="h-4 w-4" />
                <span>All file types are compressed automatically when over 500 KB. Files that cannot be optimized directly are saved as ZIP; extract to open the original. Maximum saved size: 500 KB. Source limit: 20 MB.</span>
              </div>

              <Input
                type="file"
                multiple

                onChange={(e) => {
                  const selected = Array.from(e.target.files || []);
                  setFiles((prev) => [
                    ...prev,
                    ...selected.map((file) => ({ file, invoiceNo: "" })),
                  ]);
                }}
              />

              {files.length > 0 && (
                <div className="space-y-2">
                  {files.map((f, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-2 py-1 rounded-md bg-white border text-lg text-slate-700"
                    >
                      {f.file.type.startsWith("image/") ? (
                        <ImageIcon className="h-3 w-3 shrink-0" />
                      ) : (
                        <FileText className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate max-w-[160px]">{f.file.name}</span>
                      <Input
                        type="text"
                        placeholder="Invoice No."
                        value={f.invoiceNo}
                        onChange={(e) => {
                          const value = e.target.value;
                          setFiles((prev) =>
                            prev.map((item, idx) =>
                              idx === i ? { ...item, invoiceNo: value } : item,
                            ),
                          );
                        }}
                        className="h-7 text-lg flex-1"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="text-slate-400 hover:text-red-500 shrink-0"
                        aria-label="Remove file"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </FormField>
        </div>

        {/* VERTICAL */}
        <FormSelect
          label="Vertical"
          value={form.vertical}
          onValueChange={(value) =>
            setForm({
              ...form,
              vertical: value,
              subVertical: "",
            })
          }
          options={lists.vertical.map((v) => ({ value: v.listItem, label: v.listItem }))}
          placeholder="Select"
        />

        {/* SUB VERTICAL */}
        <FormSelect
          label="Sub Vertical"
          value={form.subVertical}
          onValueChange={(value) =>
            setForm({
              ...form,
              subVertical: value,
            })
          }
          options={subVerticals.map((sv) => ({ value: sv.listItem, label: sv.listItem }))}
          placeholder="Select"
        />

        {/* PAYMENT TO TYPE */}
        <FormSelect
          label="Payment To Type"
          value={form.paymentToType}
          onValueChange={(value) =>
            setForm({
              ...form,
              paymentToType: value,
              paymentTo: "",
              paymentToId: "",
              paymentToPhoto: null,
              vendorBankName: "",
              vendorAccountNo: "",
              vendorBranchName: "",
              vendorIfsc: "",
            })
          }
          options={[
            { value: "Employee", label: "Employee" },
            { value: "Client", label: "Client" },
            { value: "Vendors", label: "Vendors" },
          ]}
          placeholder="Select"
        />

        {/* PAYMENT TO  (Vendors: Vendor Name + Vendor Bank Details) */}
        {form.paymentToType === VENDOR_TYPE ? (
          <VendorFields
            orgId={orgId}
            vendorName={form.paymentTo}
            bank={{
              bankName: form.vendorBankName,
              accountNo: form.vendorAccountNo,
              branchName: form.vendorBranchName,
              ifsc: form.vendorIfsc,
            }}
            onChange={({ vendorName, bank }) =>
              setForm((prev) => ({
                ...prev,
                paymentTo: vendorName,
                paymentToId: "",
                paymentToPhoto: null,
                vendorBankName: bank.bankName,
                vendorAccountNo: bank.accountNo,
                vendorBranchName: bank.branchName,
                vendorIfsc: bank.ifsc,
              }))
            }
          />
        ) : (
          <FormField label="Payment To">
            <PaymentToSearch
              orgId={orgId}
              value={form.paymentTo}
              valuePhoto={form.paymentToPhoto}
              valueType={form.paymentToType as "Employee" | "Client" | ""}
              restrictType={form.paymentToType as "Employee" | "Client" | ""}
              disabled={!form.paymentToType}
              placeholder={form.paymentToType ? "Search Payment To..." : "Select Payment To Type first"}
              onSelect={(item) => {
                setForm({
                  ...form,
                  paymentTo: item.name,
                  paymentToId: item._id,
                  paymentToType: item.type,
                  paymentToPhoto: item.photo || null,
                });
              }}
            />
          </FormField>
        )}

        {/* PRIORITY */}
        <FormSelect
          label="Priority"
          value={form.paymentPriority}
          onValueChange={(value) =>
            setForm({
              ...form,
              paymentPriority: value,
            })
          }
          options={lists.priority.map((p) => ({ value: p.listItem, label: p.listItem }))}
          placeholder="Select"
        />

        {/* DUE DATE */}
        <FormField label="Due Date">
          <Input
            type="date"
            value={form.dueDate}
            onChange={(e) =>
              setForm({
                ...form,
                dueDate: e.target.value,
              })
            }
          />
        </FormField>

        <FormField label="Invoice No.">
          <Input
            value={form.invoiceNo}
            onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
          />
        </FormField>

        <FormField label="Invoice Date">
          <Input
            type="date"
            value={form.invoiceDate}
            onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}
          />
        </FormField>

        {/* SUBMIT */}
        <div className="sticky bottom-0 z-30 flex flex-col-reverse gap-3 border-t bg-white/95 py-3 backdrop-blur sm:flex-row sm:justify-end md:col-span-2">
          <Button
            onClick={handleSubmit}
            disabled={submitting}
            className="bg-cyan-900 hover:bg-cyan-600 hover:text-black"
          >
            {uploading ? "Compressing and uploading..." : submitting ? "Saving..." : "Request"}
          </Button>
          <Button className="bg-orange-700 hover:bg-orange-500 hover:text-black"
            onClick={() => guardedPush("/fund-request")}>
            Cancel
          </Button>


        </div>
      </div>
    </div>
  );
}