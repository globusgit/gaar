// FILE PATH: gaar-production-main/app/(main)/work-orders/[id]/page.tsx
// (Replace/create this file with the full code below; remove this header line)

"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

import PageHeader from "@/app/_components/PageHeader";
import Notes from "@/app/_components/Notes";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FileText,
  Upload,
  Loader2,
  ExternalLink,
  Download,
  Trash2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import TenderSearchCB from "@/app/_components/searches/TenderSearchCB";
import { Textarea } from "@/components/ui/textarea";
import ClientSearch from "@/app/_components/searches/ClientSearch";
import OwnerSearch from "@/app/_components/searches/OwnerSearch";
import AmountToWords from "@/app/_components/AmountToWords";

type WorkOrderDoc = {
  _id: string;
  fileName: string;
  filePath: string;
  fileType: string;
};

export default function EditWorkOrderPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();

  const [workOrder, setWorkOrder] = useState<any>({});

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);

  const [woTypes, setWoTypes] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [bgRefundStatuses, setBGRefundStatuses] = useState([]);

  const [verticals, setVerticals] = useState([]);
  const [subVerticals, setSubVerticals] = useState([]);
  const [saving, setSaving] = useState(false);

  // Documents
  const [docs, setDocs] = useState<WorkOrderDoc[]>([]);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<WorkOrderDoc | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);

  const isReadOnly = workOrder.status === "Completed";

  const normalizeList = (data: any) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;

    if (Array.isArray(data.data)) {
      if (Array.isArray(data.data[0])) return data.data[0];
      return data.data;
    }

    return [];
  };

  const loadSystemList = async (name: string) => {
    try {
      const res = await fetch(
        `/api/system-list?listName=${encodeURIComponent(
          name,
        )}&orgId=${session?.user?.orgId}`,
      );

      if (!res.ok) {
        console.error("Failed to fetch list:", name, res.status);
        return [];
      }

      const retListData = await res.json();
      //console.log("Response List Data: ", retListData);

      return normalizeList(retListData);
    } catch (err) {
      console.error(err);
      return [];
    }
  };

  useEffect(() => {
    if (workOrder.country) {
      fetchStates(workOrder.country);
    }
  }, [workOrder.country]);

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
    if (!session?.user?.orgId) return;

    const fetchWorkOrder = async () => {
      try {
        const res = await fetch(`/api/work-order/${params.id}`);
        const data = await res.json();
        setWorkOrder(data);
        console.log("Fetched Work Order", data);
      } catch (err) {
        console.error(err);
      }
    };

    fetchWorkOrder();

    const loadData = async () => {
      setWoTypes(await loadSystemList("WO TYPE"));
      setStatuses(await loadSystemList("Work Order Status"));
      setVerticals(await loadSystemList("VERTICAL"));
      setBGRefundStatuses(await loadSystemList("BG Status"));
    };
    fetchCountries();
    loadData();
  }, [session, params.id]);

  useEffect(() => {
    if (!workOrder.vertical) return;

    const loadSubVerticals = async () => {
      const data = await fetch(
        `/api/system-list?listName=${workOrder.vertical}&orgId=${session?.user?.orgId}`,
      );

      const result = await data.json();

      setSubVerticals(normalizeList(result));
    };

    loadSubVerticals();
  }, [workOrder.vertical]);

  const handleChange = (e: any) => {
    setWorkOrder({
      ...workOrder,
      [e.target.name]: e.target.value,
    });
  };

  const loadDocuments = async () => {
    try {
      const res = await fetch(
        `/api/work-order/documents?workOrderId=${params.id}`,
      );
      if (res.ok) {
        const data = await res.json();
        setDocs(data.data || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!session?.user?.orgId || !params.id) return;
    loadDocuments();
  }, [session?.user?.orgId, params.id]);

  const uploadDocument = async () => {
    if (!docFile) return;

    setUploadingDoc(true);
    try {
      const uploadForm = new FormData();
      uploadForm.append("file", docFile);
      uploadForm.append("workOrderId", String(params.id));

      const res = await fetch("/api/work-order/upload", {
        method: "POST",
        body: uploadForm,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Upload failed");
      }

      setDocFile(null);
      setUploadDialogOpen(false);
      await loadDocuments();
    } catch (err: any) {
      alert(err.message || "Upload failed");
    } finally {
      setUploadingDoc(false);
    }
  };

  const downloadDocument = async (doc: WorkOrderDoc) => {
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

  const deleteDocument = async (doc: WorkOrderDoc) => {
    if (!confirm(`Delete "${doc.fileName}"?`)) return;

    try {
      const res = await fetch(`/api/work-order/documents/${doc._id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Delete failed");
      }

      setDocs((prev) => prev.filter((d) => d._id !== doc._id));
      setPreviewOpen(false);
      setPreviewDoc(null);
    } catch (err: any) {
      alert(err.message || "Delete failed");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await fetch(`/api/work-order/${params.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(workOrder),
      });

      if (res.ok) {
        router.push("/work-orders");
      } else {
        const data = await res.json();
        alert(data.message || "Failed to save work order");
      }
    } catch (err) {
      alert("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      <PageHeader title="Edit Work Order" />
      {isReadOnly && (
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded">
          This work order is completed and cannot be edited.
        </div>
      )}

      <form onSubmit={handleSubmit}>
      <div className="grid gap-6 lg:grid-cols-10">
        {/* 70% */}
        <div className="lg:col-span-7">
          <Card className="shadow-lg overflow-visible">
            <CardHeader>
              <CardTitle>Work Order Details</CardTitle>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* Work Order Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Work Order Information</CardTitle>
                </CardHeader>

                <CardContent className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>WO No</Label>
                    <Input
                      name="woNo"
                      value={workOrder.woNo ?? ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>WO Title</Label>
                    <Input
                      name="woTitle"
                      value={workOrder.woTitle ?? ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>WO Date</Label>
                    <Input
                      type="date"
                      name="woDate"
                      value={workOrder.woDate?.substring(0, 10) || ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div>
                    <Label>WO Type</Label>
                    <select
                      className="border rounded-lg p-2 w-full"
                      name="woType"
                      value={workOrder.woType ?? ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    >
                      <option value="">Select</option>
                      {woTypes.map((type: any) => (
                        <option key={type._id} value={type.listItem}>
                          {type.listItem}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label>Status</Label>
                    <select
                      className="border rounded-lg p-2 w-full"
                      name="status"
                      value={workOrder.status ?? ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    >
                      <option value="">Select</option>
                      {statuses.map((status: any) => (
                        <option key={status._id} value={status.listItem}>
                          {status.listItem}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Client</Label>
                    <ClientSearch
                      orgId={session?.user?.orgId ?? ""}
                      value={workOrder.client}
                      onSelect={(client) =>
                        setWorkOrder({
                          ...workOrder,

                          clientId: client._id,
                          client: client.client,
                        })
                      }
                      disabled={isReadOnly}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Tender Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Tender Information</CardTitle>
                </CardHeader>

                <CardContent className="grid md:grid-cols-2 gap-4">
                  {/* Tender Fields */}
                  <div className="relative">
                    <Label>Tender No</Label>

                      <TenderSearchCB
                        orgId={session?.user?.orgId ?? ""}
                        value={workOrder.tenderNo ?? ""}
                        onSelect={(tender) =>
                          setWorkOrder({
                            ...workOrder,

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
                        disabled={isReadOnly}
                      />
                  </div>
                  <div className="col-span-2">
                    <Label>Tender Description</Label>
                    <Textarea
                      name="tenderDesc"
                      value={workOrder.tenderDesc ?? ""}
                      readOnly
                      disabled={isReadOnly}
                    />
                  </div>
                  <div>
                    <label>Vertical</label>

                    <select
                      className="border rounded-lg p-2 w-full"
                      value={workOrder.vertical ?? ""}
                      onChange={(e) =>
                        setWorkOrder({
                          ...workOrder,
                          vertical: e.target.value,
                          subVertical: "",
                        })
                      }
                      disabled={isReadOnly}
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
                    <label>Sub Vertical</label>

                    <select
                      className="border rounded-lg p-2 w-full"
                      value={workOrder.subVertical ?? ""}
                      onChange={(e) =>
                        setWorkOrder({
                          ...workOrder,
                          subVertical: e.target.value,
                        })
                      }
                      disabled={isReadOnly}
                    >
                      <option value="">Select</option>

                      {subVerticals.map((sv: any) => (
                        <option key={sv._id} value={sv.listItem}>
                          {sv.listItem}
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>

              {/* Project Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Project Information</CardTitle>
                </CardHeader>

                <CardContent className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Project Completion Date</Label>
                    <Input
                      type="date"
                      name="projectCompletionDate"
                      value={workOrder.projectCompletionDate?.substring(0, 10) || ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Actual Start Date</Label>
                    <Input
                      type="date"
                      name="actualStartDate"
                      value={workOrder.actualStartDate?.substring(0, 10) || ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Actual End Date</Label>
                    <Input
                      type="date"
                      name="actualEndDate"
                      value={workOrder.actualEndDate?.substring(0, 10) || ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Project Manager</Label>
                    <OwnerSearch
                      orgId={session?.user?.orgId ?? ""}
                      value={workOrder.projectManager ?? ""}
                      onSelect={(employee) =>
                        setWorkOrder({
                          ...workOrder,
                          projectManager: employee.name,
                        })
                      }
                      disabled={isReadOnly}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>SCM</Label>
                    <OwnerSearch
                      orgId={session?.user?.orgId ?? ""}
                      value={workOrder.scm ?? ""}
                      onSelect={(employee) =>
                        setWorkOrder({
                          ...workOrder,
                          scm: employee.name,
                        })
                      }
                      disabled={isReadOnly}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Financial Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Financial Information</CardTitle>
                </CardHeader>

                <CardContent className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label>WO Value</Label>
                    <AmountToWords
                      amount={String(workOrder.woValue)}
                      onChange={(val) =>
                        setWorkOrder({
                          ...workOrder,
                          woValue: val,
                        })
                      }
                      readOnly={isReadOnly}
                    />
                  </div>
                  <div>
                    <Label>BG Amount</Label>
                    <AmountToWords
                      amount={String(workOrder.bgAmount)}
                      onChange={(val) =>
                        setWorkOrder({
                          ...workOrder,
                          bgAmount: val,
                        })
                      }
                      readOnly={isReadOnly}
                    />
                  </div>
                  <div>
                    <Label>BG Maturity Date</Label>
                    <Input
                      type="date"
                      name="bgMaturityDate"
                      value={workOrder.bgMaturityDate?.substring(0, 10) || ""}
                      onChange={handleChange}
                      disabled={isReadOnly}
                    />
                  </div>
                  <div>
                    <Label>Refund Status</Label>
                    <select
                      className="border rounded-lg p-2 w-full"
                      value={workOrder.bgReceivedStatus ?? ""}
                      onChange={(e) =>
                        setWorkOrder({
                          ...workOrder,
                          bgReceivedStatus: e.target.value,
                        })
                      }
                      disabled={isReadOnly}
                    >
                      <option value="">Select</option>

                      {bgRefundStatuses.map((bgRef: any) => (
                        <option key={bgRef._id} value={bgRef.listItem}>
                          {bgRef.listItem}
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>

              {/* Location Card */}
              <Card>
                <CardHeader>
                  <CardTitle>Location Information</CardTitle>
                </CardHeader>

                <CardContent className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label>Country *</label>

                    <select
                      className="border rounded-lg p-2 w-full"
                      value={workOrder.country}
                      onChange={(e) =>
                        setWorkOrder({
                          ...workOrder,
                          country: e.target.value,
                        })
                      }
                      disabled={isReadOnly}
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
                    <label>State *</label>

                    <select
                      className="border rounded-lg p-2 w-full"
                      value={workOrder.state}
                      onChange={(e) =>
                        setWorkOrder({
                          ...workOrder,
                          state: e.target.value,
                        })
                      }
                      disabled={isReadOnly}
                    >
                      <option value="">Select</option>

                      {states.map((s: any) => (
                        <option key={s.id} value={s.state}>
                          {s.state}
                        </option>
                      ))}
                    </select>
                  </div>
                </CardContent>
              </Card>
              {/* Documents Card */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Documents</CardTitle>

                  {!isReadOnly && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setUploadDialogOpen(true)}
                      className="text-cyan-700 border-cyan-200 hover:bg-cyan-50"
                    >
                      <Upload className="h-4 w-4 mr-1" />
                      Upload
                    </Button>
                  )}
                </CardHeader>

                <CardContent>
                  {docs.length === 0 && (
                    <p className="text-sm text-slate-500">No documents uploaded</p>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {docs.map((doc) => {
                      const isImage = doc.fileType.startsWith("image/");
                      const isPdf = doc.fileType === "application/pdf";
                      return (
                        <button
                          type="button"
                          key={doc._id}
                          onClick={() => {
                            setPreviewDoc(doc);
                            setPreviewOpen(true);
                            setIsPreviewMaximized(false);
                          }}
                          className="border rounded-lg p-3 bg-gray-50 flex flex-col items-center gap-2 hover:border-cyan-400 hover:shadow-sm transition-colors text-left w-full"
                        >
                          {isImage ? (
                            <img
                              src={doc.filePath}
                              alt={doc.fileName}
                              className="max-h-32 object-contain rounded"
                            />
                          ) : (
                            <div className="w-full flex flex-col items-center gap-1">
                              <FileText
                                className={`h-8 w-8 ${isPdf ? "text-red-500" : "text-slate-400"}`}
                              />
                              <span className="text-xs text-slate-700 text-center break-all">
                                {doc.fileName}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                Click to preview
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card className="sticky bottom-0 z-30 gap-0 bg-white/95 py-1 backdrop-blur">
                <CardContent className="flex justify-end gap-3 px-4 py-2">
                  <Button variant="outline" onClick={() => router.back()} className="bg-orange-700 hover:bg-orange-500 text-white">
                    Cancel
                  </Button>

                  <Button type="submit" disabled={saving || isReadOnly} className="bg-cyan-900 hover:bg-cyan-700 hover:text-black">
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </div>

        {/* 30% */}
        <div className="lg:col-span-3">
          <div className="sticky top-6">
            <Notes entityType="WORK ORDER" entityId={params.id} />
          </div>
        </div>
      </div>
      </form>

      {/* Upload Document Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>
              Upload a relevant document for this work order.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Input
              type="file"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
            />
            <p className="text-sm text-slate-500">
              All file types are compressed automatically when over 500 KB. ZIP files contain the original document; download and extract to open. Maximum saved size: 500 KB. Source limit: 20 MB.
            </p>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUploadDialogOpen(false);
                setDocFile(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={uploadDocument}
              disabled={!docFile || uploadingDoc}
              className="bg-cyan-900 hover:bg-cyan-600"
            >
              {uploadingDoc && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {uploadingDoc ? "Compressing and uploading..." : "Upload"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document Preview Dialog */}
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
                  <DialogDescription>{previewDoc.fileType}</DialogDescription>
                )}
              </div>
              <Button
                type="button"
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
                  className={
                    isPreviewMaximized
                      ? "w-full h-[80vh] rounded"
                      : "w-full h-[60vh] rounded"
                  }
                />
              )}
              {previewDoc &&
                !previewDoc.fileType.startsWith("image/") &&
                previewDoc.fileType !== "application/pdf" && (
                  <div className="flex flex-col items-center justify-center gap-3 py-12">
                    <FileText className="h-16 w-16 text-slate-300" />
                    <p className="text-sm text-slate-600">
                      {previewDoc.fileType === "application/zip"
                        ? "This ZIP contains your original document. Download and extract it to open."
                        : "Inline preview is not available for this file type."}
                    </p>
                    <Button
                      type="button"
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
                type="button"
                variant="outline"
                onClick={() => previewDoc && downloadDocument(previewDoc)}
                className="gap-2"
              >
                <Download className="h-4 w-4" />
                Download
              </Button>

              {!isReadOnly && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => previewDoc && deleteDocument(previewDoc)}
                  className="gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              )}

              <div className="flex-1" />

              <Button
                type="button"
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
    </>
  );
}