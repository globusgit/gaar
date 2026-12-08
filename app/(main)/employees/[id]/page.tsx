"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import PageHeader from "@/app/_components/PageHeader";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Input } from "@/components/ui/input";

import { Label } from "@/components/ui/label";

import { Button } from "@/components/ui/button";

import { Checkbox } from "@/components/ui/checkbox";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import { Separator } from "@/components/ui/separator";

import EmployeeSearch from "@/app/_components/EmployeeSearch";
import { ADMIN_MODULES, BASIC_USER_MODULES, sanitizeUserModules } from "@/lib/userModules";

const ACCOUNTANT_MODULES = [
  "dashboard",
  "employees",
  "clients",
  "work-orders",
  "fund-request",
  "payments",
  "receivables",
];

const ADMINISTRATOR_MODULES = ADMIN_MODULES.filter((m) => m !== "employees");

// Mirrors the role resolution in app/api/employee/route.js so this form's
// default checkbox selection always matches what the backend would assign.
function getDefaultModulesForForm(designation: string, isManager: boolean): string[] {
  if (designation === "Director") return [...ADMIN_MODULES, "task-dashboard"];
  if (designation === "Administrator") return [...ADMINISTRATOR_MODULES];
  if (designation === "ACCOUNTANT") return [...ACCOUNTANT_MODULES];
  if (isManager) return [...ADMINISTRATOR_MODULES];
  return [...BASIC_USER_MODULES];
}

type SystemListItem = {
  _id: string;
  listItem: string;
};

// Task Dashboard is only for the Director designation. Drop it from any
// selection when the designation is anything else.
function stripDirectorOnlyModules(designation: string, modules: string[]): string[] {
  return designation === "Director"
    ? modules
    : modules.filter((m) => m !== "task-dashboard");
}

type EmployeeForm = {
  _id: string;
  name: string;
  empId: string;
  phone: string;
  email: string;
  designation: string;
  managerName: string;
  managerObjId?: string;
  managerPhoto?: string;
  isManager: boolean;
  orgId: string;
  photo: string;
  status: string;
  modules: string[];
};

type OrgOption = {
  _id: string;
  orgName: string;
  orgId: string;
};

export default function CreateEmployee() {
  const router = useRouter();
  const { data: session } = useSession();
  const params = useParams();
  const role = session?.user?.role || "";

  const [form, setForm] = useState<EmployeeForm>({
    _id: "",
    name: "",
    empId: "",
    phone: "",
    email: "",
    designation: "",
    managerName: "",
    managerObjId: "",
    managerPhoto: "",
    isManager: false,
    orgId: "",
    photo: "",
    status: "",
    modules: [],
  });

  const [photo, setPhoto] = useState<File | null>(null);
  const [designations, setDesignations] = useState<SystemListItem[]>([]);
  const [organizations, setOrganizations] = useState<OrgOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [modulesManuallyEdited, setModulesManuallyEdited] = useState(true);

  const employeeId = params?.id as string;

  useEffect(() => {
    const loadEmployee = async () => {
      if (!employeeId) return;

      const res = await fetch(`/api/employee/${employeeId}`);
      const data = (await res.json()) as EmployeeForm;

      // Look up the current reporting manager so their photo can be shown.
      let managerPhoto = "";
      try {
        if (data.managerName) {
          const mRes = await fetch(
            `/api/employee?search=${encodeURIComponent(data.managerName)}&limit=20&orgId=${encodeURIComponent(data.orgId || "")}`,
          );
          if (mRes.ok) {
            const mData = await mRes.json();
            const match = (Array.isArray(mData?.data) ? mData.data : []).find(
              (e: any) =>
                (data.managerObjId && e._id === data.managerObjId) ||
                e.name === data.managerName,
            );
            managerPhoto = match?.photo || "";
          }
        }
      } catch {
        managerPhoto = "";
      }

      setForm({
        ...data,
        managerPhoto,
        modules: stripDirectorOnlyModules(
          data.designation,
          sanitizeUserModules(data.modules),
        ),
      });
    };

    loadEmployee();
  }, [employeeId]);

  useEffect(() => {
    const fetchOrganizations = async () => {
      if (role !== "SYS_ADMIN" && role !== "ADMIN") return;
      try {
        const res = await fetch("/api/organization");
        if (!res.ok) return;
        const data = await res.json();
        const orgs = Array.isArray(data?.data) ? data.data : [];
        setOrganizations(orgs);
      } catch {
        setOrganizations([]);
      }
    };
    fetchOrganizations();
  }, [role]);

  useEffect(() => {
    const fetchDesignation = async () => {
      const orgId = session?.user?.orgId;
      if (!orgId) return;

      const res = await fetch(
        `/api/system-list?listName=Designation&orgId=${orgId}`,
      );

      if (!res.ok) {
        console.error("Failed to fetch designations:", res.status);
        setDesignations([]);
        return;
      }

      const data = await res.json();

      const normalized = Array.isArray(data?.data)
        ? Array.isArray(data.data[0])
          ? (data.data[0] as SystemListItem[])
          : (data.data as SystemListItem[])
        : [];

      setDesignations(normalized);
    };

    fetchDesignation();
  }, [session?.user?.orgId]);

  const handleSubmit = async () => {
    const targetOrgId = form.orgId || session?.user?.orgId;
    if (!targetOrgId) return;

    setLoading(true);

    const formDataToSend = new FormData();

    formDataToSend.append("name", form.name);
    formDataToSend.append("employeeId", form.empId);
    formDataToSend.append("phone", form.phone);
    formDataToSend.append("email", form.email);
    formDataToSend.append("designation", form.designation);
    formDataToSend.append("isManager", String(form.isManager));
    formDataToSend.append("managerName", form.managerName);
    formDataToSend.append("orgId", targetOrgId);
    form.modules.forEach((m) => formDataToSend.append("modules", m));
    if (photo) formDataToSend.append("photo", photo);

    try {
      const res = await fetch(`/api/employee/${employeeId}`, {
        method: "PUT",
        body: formDataToSend,
      });

      if (!res.ok) {
        throw new Error("Failed to update employee");
      }

      router.push("/employees");
      router.refresh();
    } catch (error) {
      console.error(error);
      alert("Failed to update employee");
    } finally {
      setLoading(false);
    }
  };

  const fetchManagerUrl = useMemo(() => {
    const targetOrgId = form.orgId || session?.user?.orgId || "";
    return (query: string) =>
      `/api/employee?search=${encodeURIComponent(query)}&limit=20&isManager=true&activeOnly=true${
        targetOrgId ? `&orgId=${encodeURIComponent(targetOrgId)}` : ""
      }`;
  }, [form.orgId, session?.user?.orgId]);

  return (
     <>
      <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      <PageHeader title="Update Employee" />

      <div className="container mx-auto">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl">Employee Information</CardTitle>
          </CardHeader>

          <CardContent className="space-y-8">
            {/* Photo */}
            <div className="flex items-center gap-6">
              <Avatar className="h-28 w-28">
                <AvatarImage
                  src={
                    form.photo && form.photo !== "default-avatar.jpg"
                      ? `/api/files/employees/${form.photo}`
                      : "/default-avatar.jpg"
                  }
                />
                <AvatarFallback>{form.name?.charAt(0)}</AvatarFallback>
              </Avatar>

              <div className="space-y-2">
                <Label>Employee Photo</Label>

                <Input
                  type="file"
                  onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            {/* GRID STARTS HERE */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Name */}
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              {/* Employee ID */}
              <div className="space-y-2">
                <Label>Employee ID</Label>
                <Input
                  value={form.empId}
                  onChange={(e) => setForm({ ...form, empId: e.target.value })}
                />
              </div>

              {/* Designation */}
              <div className="space-y-2">
                <Label>Designation</Label>

                <Select
                  value={form.designation}
                  onValueChange={(v) =>
                    setForm((prev) => ({
                      ...prev,
                      designation: v,
                      modules: modulesManuallyEdited
                        ? stripDirectorOnlyModules(v, prev.modules)
                        : getDefaultModulesForForm(v, prev.isManager),
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    {designations.map((d) => (
                      <SelectItem key={d._id} value={d.listItem}>
                        {d.listItem}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <Label>Phone</Label>

                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label>Email</Label>

                <Input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              {organizations.length > 0 && (
                <div className="space-y-2">
                  <Label>Organization</Label>

                  <Select
                    value={form.orgId}
                    onValueChange={(v) => setForm({ ...form, orgId: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      {organizations.map((o) => (
                        <SelectItem key={o._id} value={o.orgId}>
                          {o.orgName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Status */}
              <div className="space-y-2">
                <Label>Status</Label>

                <Input value={form.status} disabled />
              </div>
            </div>

            {/* Full Width Section */}

            <div className="space-y-2">
<Label>Reporting Manager</Label>

                <EmployeeSearch
                  value={form.managerName}
                  valuePhoto={form.managerPhoto}
                  fetchUrl={fetchManagerUrl}
                  onSelect={(m) => {
                    setForm({
                      ...form,
                      managerName: m.name,
                      managerObjId: m._id,
                      managerPhoto: m.photo || "",
                    });
                  }}
                  placeholder="Search manager..."
                />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                checked={form.isManager}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    isManager: checked === true,
                    modules: modulesManuallyEdited
                      ? prev.modules
                      : getDefaultModulesForForm(prev.designation, checked === true),
                  }))
                }
              />

              <Label>Is Manager</Label>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">
                Modules
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { value: "dashboard", label: "Dashboard" },
                  { value: "employees", label: "Employees" },
                  { value: "clients", label: "Clients" },
                  { value: "work-orders", label: "Work Orders" },
                  { value: "tasks", label: "Tasks" },
                  { value: "task-dashboard", label: "Task Dashboard (Director only)" },
                  { value: "tenders", label: "Tenders" },
                  { value: "reports", label: "Reports" },
                  { value: "fund-request", label: "Fund Request" },
                  { value: "payments", label: "Payments" },
                  { value: "receivables", label: "Receivables" },
                  { value: "organizations", label: "Organizations" },
                  { value: "users", label: "Users" },
                  { value: "settings", label: "Settings" },
                  { value: "master-lists", label: "Master Lists" },
                  { value: "system-settings", label: "System Settings" },
                  { value: "audit-logs", label: "Audit Logs" },
                ]
                  .filter(
                    (module) =>
                      module.value !== "task-dashboard" ||
                      form.designation === "Director",
                  )
                  .map((module) => (
                  <div key={module.value} className="flex items-center gap-2">
                    <Checkbox
                      id={`module-${module.value}`}
                      checked={form.modules.includes(module.value)}
                      onCheckedChange={(checked) => {
                        setModulesManuallyEdited(true);
                        setForm((prev) => ({
                          ...prev,
                          modules: checked
                            ? [...prev.modules, module.value]
                            : prev.modules.filter((m) => m !== module.value),
                        }));
                      }}
                    />
                    <label
                      htmlFor={`module-${module.value}`}
                      className="text-sm text-slate-600 cursor-pointer"
                    >
                      {module.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            <div className="sticky bottom-0 z-30 flex justify-end gap-4 border-t bg-white/95 py-3 backdrop-blur">
              <Button
                variant="outline"
                onClick={() => router.push("/employees")}
                className="bg-orange-700 hover:bg-orange-500 text-white"
              >
                Cancel
              </Button>

              <Button onClick={handleSubmit} disabled={loading} className="bg-cyan-900 hover:bg-cyan-700 hover:text-black">
                {loading ? "Saving..." : "Save Employee"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>
    </>
  );
}