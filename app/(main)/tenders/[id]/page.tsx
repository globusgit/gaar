"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useParams, useRouter } from "next/navigation";
import { DateCard } from "@/app/_components/DateCard";

import {
  FileText,
  CreditCard,
  CalendarDays,
  RotateCcw,
  Pencil,
  Save,
  CheckCircle2,
  Clock3,
  AlertCircle,
  Upload,
  Loader2,
  ExternalLink,
  Download,
  Trash2,
  Maximize2,
  Minimize2,
} from "lucide-react";

import PageHeader from "@/app/_components/PageHeader";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Input } from "@/components/ui/input";

import { Label } from "@/components/ui/label";

import { Textarea } from "@/components/ui/textarea";

import { Button } from "@/components/ui/button";
import AmountToWords from "@/app/_components/AmountToWords";
import ClientSearch from "@/app/_components/searches/ClientSearch";
import Notes from "@/app/_components/Notes";
import OwnerSearch from "@/app/_components/searches/OwnerSearch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type TenderDoc = {
  _id: string;
  fileName: string;
  filePath: string;
  fileType: string;
};

export default function EditTenderPage() {
  const params = useParams();

  const router = useRouter();

  const { data: session } = useSession();

  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState<any>({});

  const [countries, setCountries] = useState<any[]>([]);
  const [states, setStates] = useState<any[]>([]);

  const [lists, setLists] = useState({
    tenderStatus: [],
    positions: [],
    verticals: [],
    bgStatuses: [],
  });
  const [subVerticals, setSubVerticals] = useState<any[]>([]);

  const [editingField, setEditingField] = useState<string | null>(null);

  // Documents
  const [docs, setDocs] = useState<TenderDoc[]>([]);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<TenderDoc | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);

  async function fetchTender() {
    try {
      const res = await fetch(`/api/tender/${params.id}`);

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to fetch tender");
      }

      const data = await res.json();

      setFormData(data);
    } catch (error) {
      console.log(error);
      alert(error instanceof Error ? error.message : "Failed to load tender");
    } finally {
      setLoading(false);
    }
  }

  const formatDateTime = (date?: string) => {
    if (!date) return "-";

    return new Date(date).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const normalizeList = (data: any) => {
    if (!data) return [];
    if (Array.isArray(data)) return data;

    if (Array.isArray(data.data)) {
      if (Array.isArray(data.data[0])) return data.data[0];
      return data.data;
    }

    return [];
  };

  const fetchList = async (name: string) => {
    try {
      const orgId = session?.user?.orgId;
      const res = await fetch(
        `/api/system-list?listName=${encodeURIComponent(name)}&orgId=${orgId}`,
      );

      if (!res.ok) {
        console.error("Failed to fetch list:", name, res.status);
        return [];
      }

      const data = await res.json();

      return normalizeList(data);
    } catch (err) {
      console.error("Failed to fetch tender status list:", err);
    }
  };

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
    const loadLists = async () => {
      const [sl, pl, vl, bgl] = await Promise.all([
        fetchList("Tender Status"),
        fetchList("Position"),
        fetchList("VERTICAL"),
        fetchList("BG Status"),
      ]);

      setLists({
        tenderStatus: sl || [],
        positions: pl || [],
        verticals: vl || [],
        bgStatuses: bgl || [],
      });
    };

    if (session?.user?.orgId) {
      loadLists();
    }
  }, [session?.user?.orgId]);

  // ---------------- SUB VERTICAL ----------------
  useEffect(() => {
    if (!formData.vertical) return setSubVerticals([]);

    fetchList(formData.vertical).then(setSubVerticals);
  }, [formData.vertical]);

  useEffect(() => {
    if (formData.country) {
      fetchStates(formData.country);
    }
  }, [formData.country]);

  useEffect(() => {
    fetchCountries();
  }, []);

  useEffect(() => {
    fetchTender();
  }, []);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;

    setFormData((prev: any) => ({
      ...prev,
      [name]: value,
    }));
  }

  const paymentCards = [
    {
      title: "EMD",
      amountField: "emdAmount",
      statusField: "emdPaymentStatus",
      dateField: "emdPaymentDate",
    },
    {
      title: "Document Fee",
      amountField: "documentFee",
      statusField: "documentFeePaymentStatus",
      dateField: "documentFeePaymentDate",
    },
    {
      title: "Transaction Fee",
      amountField: "transactionFee",
      statusField: "transactionFeePaymentStatus",
      dateField: "transactionFeePaymentDate",
    },
    {
      title: "Corpus Fund",
      amountField: "corpusFund",
      statusField: "corpusFundPaymentStatus",
      dateField: "corpusFundPaymentDate",
    },
    {
      title: "BG Amount",
      amountField: "bgAmount",
      statusField: "bgPaymentStatus",
      dateField: "bgPaymentDate",
    },
  ];
  const loadDocuments = async () => {
    try {
      const res = await fetch(`/api/tender/documents?tenderId=${params.id}`);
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
      uploadForm.append("tenderId", String(params.id));

      const res = await fetch("/api/tender/upload", {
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
    } catch (err) {
      alert(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingDoc(false);
    }
  };

  const downloadDocument = async (doc: TenderDoc) => {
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
    } catch (err) {
      alert(err instanceof Error ? err.message : "Download failed");
    }
  };

  const deleteDocument = async (doc: TenderDoc) => {
    if (!confirm(`Delete "${doc.fileName}"?`)) return;

    try {
      const res = await fetch(`/api/tender/documents/${doc._id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || "Delete failed");
      }

      setDocs((prev) => prev.filter((d) => d._id !== doc._id));
      setPreviewOpen(false);
      setPreviewDoc(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    }
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    try {
      const res = await fetch(`/api/tender/${params.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Failed to update tender");
      }

      await router.push("/tenders");
    } catch (error) {
      console.error("Tender update error:", error);
      alert(error instanceof Error ? error.message : "Failed to update tender");
    }
  }
  const updatePaymentAmount = async (field: string, value: string) => {
    try {
      const res = await fetch(`/api/tender/${params.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          [field]: value,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed");
      }

      const data = await res.json();

      setFormData((prev: any) => ({
        ...prev,
        ...data,
      }));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      <PageHeader title="Edit Tender" />

      <div className="mt-4 grid grid-cols-1 xl:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] gap-4">
        <Card className="shadow-md border overflow-visible">
          <div className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* GENERAL INFO */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-cyan-700" />
                    General Info
                  </CardTitle>
                </CardHeader>

                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="tenderNo">Tender No</Label>

                    <Input
                      id="tenderNo"
                      name="tenderNo"
                      value={formData.tenderNo || ""}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Owner</Label>
                    <OwnerSearch
                      orgId={session?.user?.orgId ?? ""}
                      value={formData.owner || ""}
                      onSelect={(emp) =>
                        setFormData((prev: any) => ({ ...prev, owner: emp.name }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Is MAF Required</Label>

                    <div className="flex items-center gap-2 h-10">
                      <input
                        type="checkbox"
                        checked={formData.isMAFRequired || false}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            isMAFRequired: e.target.checked,
                          })
                        }
                      />

                      <span>Required</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="tenderValue">Tender Value</Label>
                    <AmountToWords
                      amount={String(formData.tenderValue || "")}
                      onChange={(val) =>
                        setFormData({
                          ...formData,
                          tenderValue: val,
                        })
                      }
                    />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="description">Description</Label>

                    <Textarea
                      id="description"
                      name="description"
                      value={formData.description || ""}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>

                    <select
                      id="status"
                      name="status"
                      className="border rounded-lg p-2 w-full"
                      value={formData.status || ""}
                      onChange={(e) =>
                        setFormData((prev: any) => ({
                          ...prev,
                          status: e.target.value,
                        }))
                      }
                    >
                      <option value="">Select Status</option>

                      {lists.tenderStatus.map((sl: any) => (
                        <option key={sl._id} value={sl.listItem}>
                          {sl.listItem}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status">Position</Label>

                    <select
                      id="position"
                      name="position"
                      className="border rounded-lg p-2 w-full"
                      value={formData.position || ""}
                      onChange={(e) =>
                        setFormData((prev: any) => ({
                          ...prev,
                          position: e.target.value,
                        }))
                      }
                    >
                      <option value="">Select Position</option>

                      {lists.positions.map((pl: any) => (
                        <option key={pl._id} value={pl.listItem}>
                          {pl.listItem}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* VERTICAL */}
                  <div>
                    <label>Vertical</label>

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

                      {lists.verticals.map((v: any) => (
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
                  {/* TENDERING DEPARTMENT */}
                  <div className="space-y-2 [&_button]:h-auto [&_button]:min-h-9 [&_button]:whitespace-normal [&_button]:break-words [&_button]:py-2 [&_button]:text-left [&_button_svg]:shrink-0">
                    <Label>Tendering Department</Label>
                    <ClientSearch
                      orgId={session?.user?.orgId ?? ""}
                      value={formData.tenderingDepartment ?? ""}
                      onSelect={(client: any) =>
                        setFormData((prev: any) => ({
                          ...prev,
                          tenderingDepartment: client.client,
                        }))
                      }
                    />
                  </div>
                  {/* Client */}
                  <div className="space-y-2 [&_button]:h-auto [&_button]:min-h-9 [&_button]:whitespace-normal [&_button]:break-words [&_button]:py-2 [&_button]:text-left [&_button_svg]:shrink-0">
                    <Label>Client</Label>
                    <ClientSearch
                      orgId={session?.user?.orgId ?? ""}
                      value={formData.client ?? ""}
                      onSelect={(client: any) =>
                        setFormData((prev: any) => ({
                          ...prev,
                          client: client.client,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label>Country *</label>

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
                    <label>State *</label>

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
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CalendarDays className="h-5 w-5 text-cyan-700" />
                    Important Dates
                  </CardTitle>
                </CardHeader>

                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                    <DateCard
                      title="Tender Date"
                      name="tenderDate"
                      value={formData.tenderDate}
                      color="bg-blue-50 border-blue-200"
                      onChange={handleChange}
                    />

                    <DateCard
                      title="Pre-Bid Meeting"
                      name="preBidMeetingDate"
                      value={formData.preBidMeetingDate}
                      color="bg-amber-50 border-amber-200"
                      onChange={handleChange}
                    />

                    <DateCard
                      title="Submission Deadline"
                      name="tenderSubmissionLastDate"
                      value={formData.tenderSubmissionLastDate}
                      color="bg-red-50 border-red-200"
                      onChange={handleChange}
                    />

                    <DateCard
                      title="Opening Date"
                      name="tenderOpeningDate"
                      value={formData.tenderOpeningDate}
                      color="bg-green-50 border-green-200"
                      onChange={handleChange}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* PAYMENTS */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-cyan-700" />
                    Payments
                  </CardTitle>
                </CardHeader>

                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {paymentCards.map((item) => {
                      const status = formData[item.statusField];
                      const paymentDate = formData[item.dateField];

                      const canEdit = !paymentDate;

                      const isEditing = editingField === item.amountField;

                      return (
                        <div
                          key={item.amountField}
                          className={`rounded-xl border shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden ${
                            status === "Paid"
                              ? "border-green-200"
                              : paymentDate
                                ? "border-red-200"
                                : "border-amber-200"
                          }`}
                        >
                          {/* Header */}
                          <div
                            className={`px-4 py-3 flex justify-between items-center ${
                              status === "Paid"
                                ? "bg-green-50"
                                : paymentDate
                                  ? "bg-red-50"
                                  : "bg-amber-50"
                            }`}
                          >
                            <h3 className="font-bold text-slate-800 text-lg">
                              {item.title}
                            </h3>

                            {canEdit && (
                              <>
                                {isEditing ? (
                                  <div
                                    className="p-2 rounded-full bg-green-100 hover:bg-green-200 cursor-pointer transition-colors"
                                    onClick={async () => {
                                      await updatePaymentAmount(
                                        item.amountField,
                                        formData[item.amountField],
                                      );

                                      setEditingField(null);
                                    }}
                                  >
                                    <Save className="h-4 w-4 text-green-700" />
                                  </div>
                                ) : (
                                  <div
                                    className="p-2 rounded-full bg-cyan-100 hover:bg-cyan-200 cursor-pointer transition-colors"
                                    onClick={() =>
                                      setEditingField(item.amountField)
                                    }
                                  >
                                    <Pencil className="h-4 w-4 text-cyan-700" />
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          <div className="p-4 space-y-4">
                            {/* Amount */}

                            <div>
                              <div className="text-xs uppercase tracking-wide text-gray-500 mb-2">
                                Amount
                              </div>

                              <AmountToWords
                                amount={String(
                                  formData[item.amountField] || "",
                                )}
                                readOnly={!isEditing}
                                onChange={(val) =>
                                  setFormData((prev: any) => ({
                                    ...prev,
                                    [item.amountField]: val,
                                  }))
                                }
                              />
                            </div>

                            {/* Status */}

                            <div className="flex items-center gap-2">
                              {status === "Paid" ? (
                                <>
                                  <CheckCircle2 className="h-5 w-5 text-green-600" />

                                  <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-semibold">
                                    Paid
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Clock3 className="h-5 w-5 text-red-600" />

                                  <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 text-sm font-semibold">
                                    Pending
                                  </span>
                                </>
                              )}
                            </div>

                            {/* Payment Date */}

                            {paymentDate ? (
                              <div className="flex items-center gap-2 text-slate-600 bg-slate-50 p-2 rounded-lg">
                                <CalendarDays className="h-4 w-4" />

                                <span>{paymentDate.split("T")[0]}</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 text-amber-700 bg-amber-50 p-2 rounded-lg">
                                <AlertCircle className="h-4 w-4" />

                                <span>Payment Not Yet Made</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
              {/* REFUND INFO */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <RotateCcw className="h-5 w-5 text-cyan-700" />
                    Refund Info
                  </CardTitle>
                </CardHeader>

                <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="bg-orange-200 text-black rounded-t-lg">
                      <CardTitle>EMD Refund Information</CardTitle>
                    </CardHeader>

                    <CardContent className="grid md:grid-cols-2 gap-4 pt-4">
                      <div>
                        <Label>Refund Status</Label>

                        <select
                          className="border rounded-lg p-2 w-full"
                          value={formData.emdRefundStatus || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              emdRefundStatus: e.target.value,
                            })
                          }
                        >
                          <option value="">Select</option>
                          {lists.bgStatuses.map((item: any) => (
                            <option key={item._id} value={item.listItem}>
                              {item.listItem}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <Label>Refund Date</Label>

                        <Input
                          value={formData.emdRefundDate?.split("T")[0] || ""}
                          readOnly
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="bg-purple-200 text-black rounded-t-lg">
                      <CardTitle>BG Refund Information</CardTitle>
                    </CardHeader>

                    <CardContent className="grid md:grid-cols-2 gap-4 pt-4">
                      <div>
                        <Label>Refund Status</Label>

                        <select
                          className="border rounded-lg p-2 w-full"
                          value={formData.bgRefundStatus || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              bgRefundStatus: e.target.value,
                            })
                          }
                        >
                          <option value="">Select</option>
                          {lists.bgStatuses.map((item: any) => (
                            <option key={item._id} value={item.listItem}>
                              {item.listItem}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <Label>Refund Date</Label>

                        <Input
                          value={formData.bgRefundDate?.split("T")[0] || ""}
                          readOnly
                        />
                      </div>
                    </CardContent>
                  </Card>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-cyan-700" />
                    Remarks
                  </CardTitle>
                </CardHeader>

                <CardContent>
                  <Textarea
                    rows={6}
                    name="remarks"
                    value={formData.remarks || ""}
                    onChange={handleChange}
                    placeholder="Enter remarks..."
                  />
                </CardContent>
              </Card>
              {/* Documents Card */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Documents</CardTitle>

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
              {/* BUTTONS */}
              <div className="sticky bottom-0 z-30 flex justify-end gap-2 border-t bg-white/95 py-3 backdrop-blur">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push("/tenders")}
                  className="bg-amber-700 hover:bg-amber-500 text-white"
                >
                  Cancel
                </Button>

                <Button type="submit" className="bg-cyan-900 hover:bg-cyan-600 hover:text-black">
                  Update Tender
                </Button>
              </div>
            </form>
          </div>
        </Card>
        <Card className="shadow-md sticky top-4">
          <CardContent>
            <Notes entityType="TENDER" entityId={params.id as string} />
          </CardContent>
        </Card>
      </div>

      {/* Upload Document Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>
              Upload a relevant document for this tender.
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

              <Button
                type="button"
                variant="destructive"
                onClick={() => previewDoc && deleteDocument(previewDoc)}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </Button>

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
  );
}