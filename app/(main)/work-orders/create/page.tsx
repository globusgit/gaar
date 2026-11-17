// FILE PATH: gaar-production-main/app/(main)/work-orders/create/page.tsx
// (Replace/create this file with the full code below; remove this header line)

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Upload, FileText, Image as ImageIcon } from "lucide-react";

import PageHeader from "@/app/_components/PageHeader";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import TenderSearchCB from "@/app/_components/searches/TenderSearchCB";
import { Textarea } from "@/components/ui/textarea";
import AmountToWords from "@/app/_components/AmountToWords";
import ClientSearch from "@/app/_components/searches/ClientSearch";
import OwnerSearch from "@/app/_components/searches/OwnerSearch";
import { useFormDraftGuard } from "@/app/_components/NavigationGuard";

// A blank form - used for the initial state and for "Clear Fields".
const EMPTY_WORK_ORDER_FORM = {
  woNo: "",
  woTitle: "",

  tenderNo: "",
  tenderDesc: "",

  woDate: "",
  woType: "",
  vertical: "",
  subVertical: "",
  country: "",
  state: "",

  projectCompletionDate: "",
  actualStartDate: "",
  actualEndDate: "",

  status: "",

  client: "",
  clientId: "",

  projectManager: "",
  scm: "",

  bgAmount: 0,
  bgMaturityDate: "",
  bgReceivedStatus: "",
  woValue: 0,
  orgId: "",
};

export default function CreateWorkOrderPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const orgId = session?.user?.orgId;

  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [subVerticals, setSubVerticals] = useState<any[]>([]);
  const [verticals, setVerticals] = useState<any[]>([]);
  const [woTypes, setWoTypes] = useState<any[]>([]);

  const [countries, setCountries] = useState<any[]>([]);
  const [states, setStates] = useState<any[]>([]);

  const [formData, setFormData] = useState({ ...EMPTY_WORK_ORDER_FORM });

  // ---------------- UNSAVED DETAILS / DRAFT ----------------
  // Anything the person typed or selected (orgId is not user input).
  const hasEnteredDetails = (
    Object.keys(EMPTY_WORK_ORDER_FORM) as Array<keyof typeof EMPTY_WORK_ORDER_FORM>
  ).some((key) => key !== "orgId" && formData[key] !== EMPTY_WORK_ORDER_FORM[key]);

  const { guardedPush, discardDraft } = useFormDraftGuard({
    module: "work-order",
    values: formData,
    isDirty: hasEnteredDetails || files.length > 0,
    hasFiles: files.length > 0,
    onRestore: (draft: Partial<typeof EMPTY_WORK_ORDER_FORM>) =>
      setFormData((prev) => ({ ...prev, ...draft, orgId: prev.orgId })),
    onClear: () => {
      setFormData({ ...EMPTY_WORK_ORDER_FORM });
      setFiles([]);
    },
  });

  const normalizeList = (data: any) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;

    if (Array.isArray(data.data)) {
      if (Array.isArray(data.data[0])) return data.data[0];
      return data.data;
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

    const data = await res.json();

    return normalizeList(data);
  };

  useEffect(() => {
    if (formData.country) {
      fetchStates(formData.country);
    }
  }, [formData.country]);

  const fetchStates = async (country: string) => {
    try {
      const response = await fetch(
        `/api/country-info/states?country=${country}`,
      );

      setStates(await response.json());
    } catch (error) {
      console.log(error);
    }
  };

  const fetchCountries = async () => {
    try {
      const response = await fetch("/api/country-info");
      const data = await response.json();

      setCountries(data);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    if (!orgId) return;

    const loadVerticals = async () => {
      const verticalsList = await Promise.all([fetchList("VERTICAL", orgId)]);
      setVerticals(verticalsList[0] || []);
    };

    const loadWoTypes = async () => {
      const woTypesList = await Promise.all([fetchList("WO TYPE", orgId)]);
      setWoTypes(woTypesList[0] || []);
    };

    fetchCountries();
    loadVerticals();
    loadWoTypes();
  }, [orgId]);

  // ---------------- SUB VERTICAL ----------------
  useEffect(() => {
    if (!formData.vertical) return setSubVerticals([]);

    fetchList(formData.vertical, formData.orgId).then(setSubVerticals);
  }, [formData.vertical]);

  const handleChange = (e: any) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const saveWorkOrder = async () => {
  // Friendly client-side validation before hitting the API
  if (!formData.woNo?.trim()) {
    alert("Work Order No is required");
    return;
  }
  if (!formData.woValue || Number(formData.woValue) <= 0) {
    alert("WO Value is required");
    return;
  }

  try {
    setLoading(true);

    const res = await fetch("/api/work-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        ...formData,
        orgId: session?.user?.orgId,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message);
    }

    // The work order now exists, so any saved draft is no longer needed.
    discardDraft();

    const workOrderId = data?.data?._id;

    if (workOrderId && files.length > 0) {
      setUploading(true);

      const failures: string[] = [];
      for (const file of files) {
        try {
          const uploadForm = new FormData();
          uploadForm.append("file", file);
          uploadForm.append("workOrderId", workOrderId);

          const upload = await fetch("/api/work-order/upload", {
            method: "POST",
            body: uploadForm,
          });

          if (!upload.ok) {
            const uploadError = await upload.json().catch(() => ({}));
            throw new Error(uploadError.message || "Upload failed");
          }
        } catch (uploadErr: any) {
          failures.push(`${file.name}: ${uploadErr?.message || "Upload failed"}`);
        }
      }

      setUploading(false);

      if (failures.length) {
        alert(
          `Work order ${formData.woNo} was created, but these documents were not uploaded:\n${failures.join("\n")}\nYou can upload them again from the work order's Documents section.`,
        );
        router.push(`/work-orders/${workOrderId}`);
        return;
      }
    }

    router.push("/work-orders");
  } catch (error: any) {
    // Fallback: clean up raw Mongoose messages if one slips through
    const rawMessage = error.message || "Something went wrong!";
    const friendlyMessage = rawMessage.includes("validation failed")
      ? "Please fill in all required fields correctly."
      : rawMessage;

    alert(friendlyMessage);
  } finally {
    setLoading(false);
    setUploading(false);
  }
};

  return (
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      <PageHeader title="Create Work Order" />

      <div className="bg-white rounded-lg border p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* WO No */}
          <div>
            <Label className="font-bold">Work Order No</Label>
            <Input name="woNo" value={formData.woNo} onChange={handleChange} />
          </div>

          {/* WO Title */}
          <div>
            <Label className="font-bold">Work Order Title</Label>
            <Input
              name="woTitle"
              value={formData.woTitle}
              onChange={handleChange}
            />
          </div>

          {/* WO Date */}
          <div>
            <Label className="font-bold">WO Date</Label>
            <Input
              type="date"
              name="woDate"
              value={formData.woDate}
              onChange={handleChange}
            />
          </div>

          {/* WO Type */}
          <div>
            <Label className="font-bold">WO Type</Label>
            <select
              className="border rounded-lg p-2 w-full"
              name="woType"
              value={formData.woType}
              onChange={handleChange}
            >
              <option value="">Select</option>
              {woTypes.map((type: any) => (
                <option key={type._id} value={type.listItem}>
                  {type.listItem}
                </option>
              ))}
            </select>
          </div>

          {/* Tender Search */}
          <div className="relative">
            <Label className="font-bold">Tender No</Label>

            <TenderSearchCB
              orgId={session?.user?.orgId ?? ""}
              value={formData.tenderNo}
              onSelect={(tender) =>
                setFormData({
                  ...formData,

                  tenderNo: tender.tenderNo,
                  tenderDesc: tender.description,

                  woValue: tender.tenderValue ?? 0,
                  country: tender.country || "",
                  state: tender.state || "",
                  vertical: tender.vertical || "",
                  subVertical: tender.subVertical || "",
                  bgAmount: tender.bgAmount ?? 0,

                  client: tender.client || "",
                  clientId: tender.clientId || "",
                })
              }
            />
          </div>

          {/* WO Value */}
          <div>
            <Label className="font-bold">WO Value</Label>
            <AmountToWords
              amount={String(formData.woValue)}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  woValue: Number(val),
                })
              }
            />
          </div>

          {/* Tender Name */}
          <div className="col-span-2">
            <Label className="font-bold">Tender Description</Label>
            <Textarea name="tenderDesc" value={formData.tenderDesc} readOnly />
          </div>

          <div>
            <label className="font-bold">Vertical</label>

            <select
              className="border rounded-lg p-2 w-full"
              value={formData.vertical}
              onChange={(e) =>
                setFormData({
                  ...formData,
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

          {/* SUB VERTICAL */}
          <div>
            <label className="font-bold">Sub Vertical</label>

            <select
              className="border rounded-lg p-2 w-full"
              value={formData.subVertical}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  subVertical: e.target.value,
                })
              }
            >
              <option value="">Select</option>

              {subVerticals.map((sv: any) => (
                <option key={sv._id} value={sv.listItem}>
                  {sv.listItem}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold">Country *</label>

            <select
              className="border rounded-lg p-2 w-full"
              value={formData.country}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  country: e.target.value,
                })
              }
            >
              <option value="">Select</option>

              {countries.map((c: any) => (
                <option key={c.id} value={c.country}>
                  {c.country}
                </option>
              ))}
            </select>
          </div>

<div>
             <label className="font-bold">State *</label>

             <select
               className="border rounded-lg p-2 w-full"
               value={formData.state}
               onChange={(e) =>
                 setFormData({
                   ...formData,
                   state: e.target.value,
                 })
               }
             >
               <option value="">Select</option>

               {states.map((s: any) => (
                 <option key={s.id} value={s.state}>
                   {s.state}
                 </option>
               ))}
             </select>
           </div>

           {/* Project Manager */}
           <div>
             <Label className="font-bold">Project Manager</Label>
             <OwnerSearch
               orgId={session?.user?.orgId ?? ""}
               value={formData.projectManager}
               onSelect={(emp) =>
                 setFormData({
                   ...formData,
                   projectManager: emp.name,
                 })
               }
             />
           </div>

           {/* SCM */}
           <div>
             <Label className="font-bold">SCM</Label>
             <OwnerSearch
               orgId={session?.user?.orgId ?? ""}
               value={formData.scm}
               onSelect={(emp) =>
                 setFormData({
                   ...formData,
                   scm: emp.name,
                 })
               }
             />
           </div>

           {/* Project Completion Date */}
           <div>
             <Label className="font-bold">Project Completion Date</Label>
            <Input
              type="date"
              name="projectCompletionDate"
              value={formData.projectCompletionDate}
              onChange={handleChange}
            />
          </div>

          {/* Client */}
          <div>
            <Label className="font-bold">Client</Label>
            <ClientSearch
              orgId={session?.user?.orgId ?? ""}
              value={formData.client}
              onSelect={(client) =>
                setFormData({
                  ...formData,

                  clientId: client._id,
                  client: client.client,
                })
              }
            />
          </div>

          {/* BG Amount */}
          <div>
            <Label className="font-bold">BG Amount</Label>
            <AmountToWords
              amount={String(formData.bgAmount)}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  bgAmount: Number(val),
                })
              }
            />
          </div>

          {/* BG Maturity Date */}
          <div>
            <Label className="font-bold">BG Maturity Date</Label>
            <Input
              type="date"
              name="bgMaturityDate"
              value={formData.bgMaturityDate}
              onChange={handleChange}
            />
          </div>

          {/* DOCUMENTS */}
          <div className="md:col-span-2">
            <Label className="font-bold">Documents</Label>
            <div className="mt-2 border rounded-lg p-4 bg-gray-50 space-y-3">
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <Upload className="h-4 w-4 shrink-0" />
                <span>
                  All file types are compressed automatically when over 500 KB. Files that cannot be optimized directly are saved as ZIP; extract to open the original. Maximum saved size: 500 KB. Source limit: 20 MB.
                </span>
              </div>

              <Input
                type="file"
                multiple
                value=""
                onChange={(e) => {
                  const selected = Array.from(e.target.files || []);
                  setFiles((prev) => [...prev, ...selected]);
                }}
              />

              {files.length > 0 && (
                <div className="space-y-2">
                  {files.map((file, i) => (
                    <div
                      key={`${file.name}-${i}`}
                      className="flex items-center gap-2 px-2 py-1 rounded-md bg-white border text-sm text-slate-700"
                    >
                      {file.type.startsWith("image/") ? (
                        <ImageIcon className="h-4 w-4 shrink-0" />
                      ) : (
                        <FileText className="h-4 w-4 shrink-0" />
                      )}
                      <span className="truncate flex-1">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setFiles((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="text-slate-400 hover:text-red-500 shrink-0 text-lg leading-none"
                        aria-label="Remove file"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end gap-4">
          <Button
            onClick={saveWorkOrder}
            disabled={loading}
            className="bg-cyan-900 hover:bg-cyan-600 hover:text-black"
          >
            {uploading
              ? "Compressing and uploading..."
              : loading
                ? "Saving..."
                : "Create Work Order"}
          </Button>
          <Button className="bg-orange-700 hover:bg-orange-500 hover:text-black"
          onClick={() => guardedPush("/work-orders")}>
            Cancel
          </Button>

        </div>
      </div>
    </div>
  );
}