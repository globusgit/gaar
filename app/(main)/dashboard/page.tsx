// FILE PATH: gaar-production-main/app/(main)/dashboard/page.tsx
// (Replace/create this file with the full code below; remove this header line)

"use client";

import { useMemo, useEffect, useState, useRef } from "react";
import { useSession } from "next-auth/react";
import * as XLSX from "xlsx";

import {
  Receipt,
  Wallet,
  BriefcaseBusiness,
  ShieldCheck,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  PauseCircle,
  FileClock,
  BadgeCheck,
  Loader2,
  Users,
  User,
  Building2,
  FileText,
  X,
  Download,
  ChevronDown,
} from "lucide-react";
import PageHeader from "@/app/_components/PageHeader";
import { convertToWords } from "@/lib/convertToWords";
import { PersonName } from "@/app/_components/PersonAvatar";

type IconType = React.ComponentType<{ className?: string }>;

type DashboardCardProps = {
  title: string;
  icon: IconType;
  iconBg: string;
  children: React.ReactNode;
  className?: string;
};

type StatItemProps = {
  icon: IconType;
  label: string;
  value: string | number;
  color: string;
  moduleType?: string;
  moduleName?: string;
  onSelect?: (moduleName: string, moduleType: string) => void;
  rawAmount?: number;
};

type ListItemData = {
  _id: string;
  [key: string]: any;
};

type FundRequestItem = {
  _id: string;
  frNo?: string;
  frNumber?: string;
  requestedBy?: string;
  requestedByPhoto?: string | null;
  requestedByName?: string;
  amount: number;
  status?: string;
};

type ReceivableItem = {
  _id: string;
  paymentFrom: string;
  invoiceNumber?: string;
  balanceReceivableAmount: number;
  dueDate?: string | null;
  status?: string;
};

type DashboardData = {
  totalReceivableAmount?: number;
  totalReceivedAmount?: number;
  totalBalanceReceivableAmount?: number;
  totalPastDueDateReceivables?: number;
  totalPaymentAmount?: number;
  totalPaidAmount?: number;
  totalBalancePaymentAmount?: number;
  totalPastDueDatePayments?: number;
  totalWorkOrders?: number;
  totalPendingWorkOrders?: number;
  totalCompletedWorkOrders?: number;
  totalOverdueWorkOrders?: number;
  totalSuspendedWorkOrders?: number;
};

const DASHBOARD_REQUEST_TIMEOUT_MS = 15_000;

async function fetchDashboardData(
  url: string,
  fallback: Record<string, unknown> = {},
): Promise<Response> {
  const controller = new AbortController();
  const timeout = window.setTimeout(
    () => controller.abort(),
    DASHBOARD_REQUEST_TIMEOUT_MS,
  );

  try {
    return await fetch(url, {
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    // A timeout is expected to use the fallback response below. Logging the
    // resulting AbortError with console.error makes Next.js show its error
    // overlay even though the rejection is handled here.
    if (!controller.signal.aborted) {
      console.error(`Dashboard request failed: ${url}`, error);
    }
    return new Response(JSON.stringify(fallback), {
      headers: { "Content-Type": "application/json" },
    });
  } finally {
    window.clearTimeout(timeout);
  }
}

export default function DashboardPage() {
  const { data: session, status } = useSession();

  const jwtModules = session?.user?.modules || [];
  const [userModules, setUserModules] = useState<string[]>(jwtModules);
  const userModulesRef = useRef<string[]>(jwtModules);
  const hasLoadedDashboard = useRef(false);
  userModulesRef.current = userModules;
  const userModulesKey = userModules.join("|");

  // State for list view
  const [selectedModule, setSelectedModule] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [listData, setListData] = useState<ListItemData[]>([]);
  const [listLoading, setListLoading] = useState(false);

  // Pending cards are hidden by default and expand like a dropdown on click
  const [openPanels, setOpenPanels] = useState({
    approval: false,
    authorization: false,
    receivables: false,
  });
  const togglePanel = (key: "approval" | "authorization" | "receivables") =>
    setOpenPanels((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.id) return;

    let isMounted = true;

    const fetchModules = async () => {
      try {
        const res = await fetch("/api/user/current");
        if (!res.ok) return;
        const data = await res.json();
        const modules = data?.data?.modules || [];
        if (isMounted) {
          setUserModules(modules);
        }
      } catch (err) {
        console.error("Failed to fetch user modules:", err);
      }
    };

    fetchModules();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.id, status]);

  const [loading, setLoading] = useState(status === "loading");

  const [receivables, setReceivables] = useState<DashboardData | null>(null);
  const [payments, setPayments] = useState<DashboardData | null>(null);
  const [workOrders, setWorkOrders] = useState<DashboardData | null>(null);
  const [amcWorkOrders, setAmcWorkOrders] = useState<DashboardData | null>(null);

  const [fundRequests, setFundRequests] = useState<FundRequestItem[]>([]);
  const [pendingReceivables, setPendingReceivables] = useState<ReceivableItem[]>([]);

  const [employeeStats, setEmployeeStats] = useState<{ totalEmployees?: number; totalManagers?: number; totalActive?: number } | null>(null);
  const [clientStats, setClientStats] = useState<{ totalClients?: number } | null>(null);
  const [tenderStats, setTenderStats] = useState<{ totalTenders?: number; totalActive?: number; pendingTenders?: number; l1Tenders?: number; l2Tenders?: number; lostTenders?: number } | null>(null);
  const [userStats, setUserStats] = useState<{ totalUsers?: number; firstLoginPending?: number } | null>(null);
  const [orgStats, setOrgStats] = useState<{ totalOrganizations?: number } | null>(null);

  const pendingApprovalFRs = useMemo(() => {
    return fundRequests.filter((item) => item.status === "Pending Approval");
  }, [fundRequests]);

  const pendingAuthorizationFRs = useMemo(() => {
    return fundRequests.filter(
      (item) => item.status === "Pending Authorization",
    );
  }, [fundRequests]);

  const getArrayData = (response: unknown): unknown[] => {
    if (Array.isArray(response)) {
      return response;
    }

    if (response && typeof response === "object" && "data" in response) {
      const inner = (response as { data: unknown }).data;
      if (Array.isArray(inner)) {
        return inner;
      }
    }

    return [];
  };

  useEffect(() => {
    if (status !== "authenticated") {
      if (status !== "loading") {
        setLoading(false);
      }
      return;
    }

    let isMounted = true;

    const fetchDashboard = async () => {
      try {
        if (!hasLoadedDashboard.current) {
          setLoading(true);
        }

        const [
          receivableRes,
          paymentRes,
          workOrderRes,
          amcWorkOrderRes,
          fundRequestRes,
          filteredReceivableRes,
          employeeRes,
          clientRes,
          tenderRes,
          userRes,
          orgRes,
        ] = await Promise.all([
          userModulesRef.current.includes("receivables")
            ? fetchDashboardData("/api/receivable/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("payments")
            ? fetchDashboardData("/api/payment/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("work-orders")
            ? fetchDashboardData("/api/work-order/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("work-orders")
            ? fetchDashboardData("/api/work-order/dashboard/amc")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("fund-request")
            ? fetchDashboardData("/api/fund-request/filtered", { data: [] })
            : Promise.resolve(new Response(JSON.stringify({ data: [] }), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("receivables")
            ? fetchDashboardData("/api/receivable/dashboard/filtered", { data: [] })
            : Promise.resolve(new Response(JSON.stringify({ data: [] }), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("employees")
            ? fetchDashboardData("/api/employee/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("clients")
            ? fetchDashboardData("/api/client/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("tenders")
            ? fetchDashboardData("/api/tender/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("users")
            ? fetchDashboardData("/api/user/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
          userModulesRef.current.includes("organizations")
            ? fetchDashboardData("/api/organization/dashboard")
            : Promise.resolve(new Response(JSON.stringify({}), { headers: { "Content-Type": "application/json" } })),
        ]);

        if (!isMounted) return;

        let receivableData: DashboardData = {};
        let paymentData: DashboardData = {};
        let workOrderData: DashboardData = {};
        let amcWorkOrderData: DashboardData = {};
        let fundRequestData: unknown = { data: [] };
        let filteredReceivableData: unknown = { data: [] };
        let employeeData: { totalEmployees?: number; totalManagers?: number; totalActive?: number } = {};
        let clientData: { totalClients?: number } = {};
        let tenderData: { totalTenders?: number; totalActive?: number } = {};
        let userData: { totalUsers?: number; firstLoginPending?: number } = {};
        let orgData: { totalOrganizations?: number } = {};

        try {
          [
            receivableData,
            paymentData,
            workOrderData,
            amcWorkOrderData,
            fundRequestData,
            filteredReceivableData,
            employeeData,
            clientData,
            tenderData,
            userData,
            orgData,
          ] = await Promise.all([
            receivableRes.json().catch(() => ({})),
            paymentRes.json().catch(() => ({})),
            workOrderRes.json().catch(() => ({})),
            amcWorkOrderRes.json().catch(() => ({})),
            fundRequestRes.json().catch(() => ({ data: [] })),
            filteredReceivableRes.json().catch(() => ({ data: [] })),
            employeeRes.json().catch(() => ({})),
            clientRes.json().catch(() => ({})),
            tenderRes.json().catch(() => ({})),
            userRes.json().catch(() => ({})),
            orgRes.json().catch(() => ({})),
          ]);
        } catch {
          // ignore JSON parse errors for empty/failed responses
        }

        if (!isMounted) return;

        setReceivables(receivableData);
        setPayments(paymentData);
        setWorkOrders(workOrderData);
        setAmcWorkOrders(amcWorkOrderData);
        setEmployeeStats(employeeData);
        setClientStats(clientData);
        setTenderStats(tenderData);
        setUserStats(userData);
        setOrgStats(orgData);

        setFundRequests(getArrayData(fundRequestData) as FundRequestItem[]);

        const sortedReceivables = (
          getArrayData(filteredReceivableData) as ReceivableItem[]
        )
          .filter(
            (item) =>
              item.balanceReceivableAmount > 0 && item.status !== "Received",
          )
          .sort((a, b) => {
            if (!a.dueDate) return 1;
            if (!b.dueDate) return -1;
            return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
          });

        setPendingReceivables(sortedReceivables);
      } finally {
        if (isMounted) {
          hasLoadedDashboard.current = true;
          setLoading(false);
        }
      }
    };

    fetchDashboard();

    return () => {
      isMounted = false;
    };
  }, [status, userModulesKey]);

  const fetchListData = async (moduleName: string, moduleType: string) => {
    setListLoading(true);
    try {
      let url = "";
      let filterFn: (item: any) => boolean = () => true;

      // Map module type to API endpoint and filter function
      if (moduleName === "receivables") {
        url = `/api/receivable?limit=100`;
        if (moduleType === "Received") {
          filterFn = (item) => item.type === "Partial" || item.type === "Received";
        } else if (moduleType === "Pending") {
          filterFn = (item) => item.balanceReceivableAmount > 0 && item.status !== "Received";
        } else if (moduleType === "Past Due Date") {
          filterFn = (item) => {
            if (!item.dueDate || !item.balanceReceivableAmount || item.balanceReceivableAmount <= 0) {
              return false;
            }
            return new Date(item.dueDate) < new Date();
          };
        }
      } else if (moduleName === "payments") {
        url = `/api/payment?limit=100`;
        if (moduleType === "Paid") {
          filterFn = (item) => item.status === "Paid" || item.balanceAmount === 0;
        } else if (moduleType === "Pending") {
          filterFn = (item) => item.balanceAmount > 0 && item.status !== "Paid";
        } else if (moduleType === "Past Due Date") {
          filterFn = (item) => {
            if (!item.dueDate || !item.balanceAmount || item.balanceAmount <= 0) {
              return false;
            }
            return new Date(item.dueDate) < new Date();
          };
        }
      } else if (moduleName === "work-orders") {
        url = `/api/work-order?limit=100`;
        if (moduleType === "Live") {
          filterFn = (item) => ["Live", "Pending"].includes(item.status);
        } else if (moduleType === "Completed") {
          filterFn = (item) => item.status === "Completed";
        } else if (moduleType === "Suspended") {
          filterFn = (item) => item.status === "Suspended";
        }
      } else if (moduleName === "amc-work-orders") {
        url = `/api/work-order?limit=100&amc=true`;
        if (moduleType === "Live") {
          filterFn = (item) => ["Live", "Pending"].includes(item.status);
        } else if (moduleType === "Completed") {
          filterFn = (item) => item.status === "Completed";
        }
      } else if (moduleName === "employees") {
        url = `/api/employee?limit=100`;
        if (moduleType === "Managers") {
          filterFn = (item) => item.isManager === true;
        } else if (moduleType === "Active") {
          filterFn = (item) => item.status === "Active";
        }
      } else if (moduleName === "clients") {
        url = `/api/client?limit=100`;
      } else if (moduleName === "tenders") {
        url = `/api/tender?limit=100`;
        if (moduleType === "Active") {
          filterFn = (item) => item.status === "Active";
        } else if (moduleType === "Pending") {
          filterFn = (item) => ["Submitted", "Draft", "Pending"].includes(item.status);
        } else if (moduleType === "L1") {
          filterFn = (item) => item.position === "L1";
        } else if (moduleType === "L2") {
          filterFn = (item) => item.position === "L2";
        } else if (moduleType === "Lost") {
          filterFn = (item) => item.status === "Lost";
        }
      } else if (moduleName === "users") {
        url = `/api/user?limit=100`;
        if (moduleType === "First Login Pending") {
          filterFn = (item) => item.isFirstLogin === true;
        }
      } else if (moduleName === "organizations") {
        url = `/api/organization?limit=100`;
      }

      if (!url) return;

      const fetchPage = async (page: number) => {
        const separator = url.includes("?") ? "&" : "?";
        const res = await fetch(`${url}${separator}page=${page}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`Failed to fetch page ${page}`);
        return res.json();
      };

      const firstPage = await fetchPage(1);
      const getItems = (response: any): ListItemData[] => {
        if (Array.isArray(response)) return response;
        return Array.isArray(response?.data) ? response.data : [];
      };

      let items = getItems(firstPage);
      const totalPages = Math.max(1, Number(firstPage?.totalPages) || 1);

      if (totalPages > 1) {
        const remainingPages = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) => fetchPage(index + 2)),
        );
        items = items.concat(...remainingPages.map(getItems));
      }

      // Apply filter function
      const filteredItems = moduleType === "Total" ? items : items.filter(filterFn);

      setListData(filteredItems);
      setSelectedModule(moduleName);
      setSelectedType(moduleType);
    } catch (err) {
      console.error("Failed to fetch list data:", err);
    } finally {
      setListLoading(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-cyan-700" />
      </div>
    );
  }

  const cards = [
    ...(userModules.includes("receivables")
      ? [
          {
            title: "Receivables",
            icon: Receipt,
            iconBg: "bg-emerald-600",
            children: (
              <>
                <StatItem
                  icon={Wallet}
                  label="Total"
                  value={`₹${Number(receivables?.totalReceivableAmount || 0).toLocaleString("en-IN")}`}
                  rawAmount={Number(receivables?.totalReceivableAmount || 0)}
                  color="bg-slate-700"
                  moduleName="receivables"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={CheckCircle2}
                  label="Received"
                  value={`₹${Number(receivables?.totalReceivedAmount || 0).toLocaleString("en-IN")}`}
                  rawAmount={Number(receivables?.totalReceivedAmount || 0)}
                  color="bg-emerald-600"
                  moduleName="receivables"
                  moduleType="Received"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={Clock3}
                  label="Pending"
                  value={`₹${Number(receivables?.totalBalanceReceivableAmount || 0).toLocaleString("en-IN")}`}
                  rawAmount={Number(receivables?.totalBalanceReceivableAmount || 0)}
                  color="bg-amber-500"
                  moduleName="receivables"
                  moduleType="Pending"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={AlertTriangle}
                  label="Past Due Date"
                  value={`${receivables?.totalPastDueDateReceivables || 0}`}
                  color="bg-red-500"
                  moduleName="receivables"
                  moduleType="Past Due Date"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
    ...(userModules.includes("payments")
      ? [
          {
            title: "Payments",
            icon: Wallet,
            iconBg: "bg-blue-600",
            children: (
              <>
                <StatItem
                  icon={Wallet}
                  label="Total"
                  value={`₹${Number(payments?.totalPaymentAmount || 0).toLocaleString("en-IN")}`}
                  rawAmount={Number(payments?.totalPaymentAmount || 0)}
                  color="bg-slate-700"
                  moduleName="payments"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={CheckCircle2}
                  label="Paid"
                  value={`₹${Number(payments?.totalPaidAmount || 0).toLocaleString("en-IN")}`}
                  rawAmount={Number(payments?.totalPaidAmount || 0)}
                  color="bg-blue-600"
                  moduleName="payments"
                  moduleType="Paid"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={Clock3}
                  label="Pending"
                  value={`₹${Number(payments?.totalBalancePaymentAmount || 0).toLocaleString("en-IN")}`}
                  rawAmount={Number(payments?.totalBalancePaymentAmount || 0)}
                  color="bg-amber-500"
                  moduleName="payments"
                  moduleType="Pending"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={AlertTriangle}
                  label="Past Due Date"
                  value={`${payments?.totalPastDueDatePayments || 0}`}
                  color="bg-red-500"
                  moduleName="payments"
                  moduleType="Past Due Date"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
    ...(userModules.includes("work-orders")
      ? [
          {
            title: "Work Orders",
            icon: BriefcaseBusiness,
            iconBg: "bg-violet-600",
            children: (
              <>
                <StatItem
                  icon={BriefcaseBusiness}
                  label="Total"
                  value={workOrders?.totalWorkOrders || 0}
                  color="bg-slate-700"
                  moduleName="work-orders"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={BadgeCheck}
                  label="Live"
                  value={workOrders?.totalPendingWorkOrders || 0}
                  color="bg-green-600"
                  moduleName="work-orders"
                  moduleType="Live"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={CheckCircle2}
                  label="Completed"
                  value={workOrders?.totalCompletedWorkOrders || 0}
                  color="bg-blue-600"
                  moduleName="work-orders"
                  moduleType="Completed"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={PauseCircle}
                  label="Suspended"
                  value={workOrders?.totalSuspendedWorkOrders || 0}
                  color="bg-red-500"
                  moduleName="work-orders"
                  moduleType="Suspended"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
          {
            title: "AMC Work Orders",
            icon: ShieldCheck,
            iconBg: "bg-cyan-600",
            children: (
              <>
                <StatItem
                  icon={ShieldCheck}
                  label="Total"
                  value={amcWorkOrders?.totalWorkOrders || 0}
                  color="bg-slate-700"
                  moduleName="amc-work-orders"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={BadgeCheck}
                  label="Live"
                  value={amcWorkOrders?.totalPendingWorkOrders || 0}
                  color="bg-green-600"
                  moduleName="amc-work-orders"
                  moduleType="Live"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={CheckCircle2}
                  label="Completed"
                  value={amcWorkOrders?.totalCompletedWorkOrders || 0}
                  color="bg-cyan-600"
                  moduleName="amc-work-orders"
                  moduleType="Completed"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
    ...(userModules.includes("employees")
      ? [
          {
            title: "Employees",
            icon: Users,
            iconBg: "bg-indigo-600",
            children: (
              <>
                <StatItem
                  icon={Users}
                  label="Total"
                  value={employeeStats?.totalEmployees || 0}
                  color="bg-slate-700"
                  moduleName="employees"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={User}
                  label="Managers"
                  value={employeeStats?.totalManagers || 0}
                  color="bg-indigo-600"
                  moduleName="employees"
                  moduleType="Managers"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={CheckCircle2}
                  label="Active"
                  value={employeeStats?.totalActive || 0}
                  color="bg-green-600"
                  moduleName="employees"
                  moduleType="Active"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
    ...(userModules.includes("clients")
      ? [
          {
            title: "Clients",
            icon: Building2,
            iconBg: "bg-teal-600",
            children: (
              <>
                <StatItem
                  icon={Building2}
                  label="Total Clients"
                  value={clientStats?.totalClients || 0}
                  color="bg-teal-600"
                  moduleName="clients"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
    ...(userModules.includes("tenders")
      ? [
          {
            title: "Tenders",
            icon: FileText,
            iconBg: "bg-orange-600",
            className: "xl:col-span-3",
            children: (
              <div className="grid grid-cols-2 gap-7">
                <StatItem
                  icon={FileText}
                  label="Total"
                  value={tenderStats?.totalTenders || 0}
                  color="bg-slate-700"
                  moduleName="tenders"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={BadgeCheck}
                  label="Active"
                  value={tenderStats?.totalActive || 0}
                  color="bg-green-600"
                  moduleName="tenders"
                  moduleType="Active"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={Clock3}
                  label="Pending"
                  value={tenderStats?.pendingTenders || 0}
                  color="bg-amber-500"
                  moduleName="tenders"
                  moduleType="Pending"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={BadgeCheck}
                  label="L1"
                  value={tenderStats?.l1Tenders || 0}
                  color="bg-emerald-600"
                  moduleName="tenders"
                  moduleType="L1"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={BadgeCheck}
                  label="L2"
                  value={tenderStats?.l2Tenders || 0}
                  color="bg-blue-600"
                  moduleName="tenders"
                  moduleType="L2"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={AlertTriangle}
                  label="Lost"
                  value={tenderStats?.lostTenders || 0}
                  color="bg-red-500"
                  moduleName="tenders"
                  moduleType="Lost"
                  onSelect={fetchListData}
                />
              </div>
            ),
          },
        ]
      : []),
    ...(userModules.includes("users")
      ? [
          {
            title: "Users",
            icon: User,
            iconBg: "bg-pink-600",
            children: (
              <>
                <StatItem
                  icon={User}
                  label="Total Users"
                  value={userStats?.totalUsers || 0}
                  color="bg-slate-700"
                  moduleName="users"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
                <StatItem
                  icon={AlertTriangle}
                  label="First Login Pending"
                  value={userStats?.firstLoginPending || 0}
                  color="bg-amber-500"
                  moduleName="users"
                  moduleType="First Login Pending"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
    ...(userModules.includes("organizations")
      ? [
          {
            title: "Organizations",
            icon: Building2,
            iconBg: "bg-gray-700",
            children: (
              <>
                <StatItem
                  icon={Building2}
                  label="Total Organizations"
                  value={orgStats?.totalOrganizations || 0}
                  color="bg-gray-700"
                  moduleName="organizations"
                  moduleType="Total"
                  onSelect={fetchListData}
                />
              </>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-3 p-2 sm:p-3 lg:p-4">
      {/* Header */}
      <PageHeader title="Dashboard" />
      <div className="mb-8"></div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-8">
        {cards.map((card) => (
          <DashboardCard
            key={card.title}
            title={card.title}
            icon={card.icon}
            iconBg={card.iconBg}
            className={card.className}
          >
            {card.children}
          </DashboardCard>
        ))}
      </div>

      {/* List View Popup Modal */}
      {selectedModule && selectedType && (
        <ListViewModal
          moduleName={selectedModule}
          moduleType={selectedType}
          data={listData}
          loading={listLoading}
          onClose={() => {
            setSelectedModule(null);
            setSelectedType(null);
            setListData([]);
          }}
        />
      )}

      {/* Bottom Layout */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Column */}
        <div className="space-y-6">
          {userModules.includes("fund-request") && (
            <>
              {/* Pending Approval */}
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <button
                  type="button"
                  onClick={() => togglePanel("approval")}
                  aria-expanded={openPanels.approval}
                  className={`flex w-full items-center gap-3 text-left ${openPanels.approval ? "mb-5" : ""}`}
                >
                  <div className="rounded-2xl bg-amber-500 p-3">
                    <FileClock className="h-5 w-5 text-white" />
                  </div>

                  <h2 className="flex-1 text-lg font-semibold text-slate-800">
                    Pending Approval FR&apos;s
                  </h2>

                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-600">
                    {pendingApprovalFRs.length}
                  </span>

                  <ChevronDown
                    className={`h-5 w-5 text-slate-500 transition-transform duration-200 ${openPanels.approval ? "rotate-180" : ""}`}
                  />
                </button>

                {openPanels.approval && (
                <div className="space-y-3">
                  {pendingApprovalFRs.length === 0 && (
                    <p className="text-sm text-slate-500">No pending approvals</p>
                  )}

                  {pendingApprovalFRs.map((item: FundRequestItem) => (
                    <div
                      key={item._id}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">
                            {item.frNo}
                          </p>

                          <div className="text-sm text-slate-500">
                            <PersonName name={item.requestedBy} photo={item.requestedByPhoto} size="xs" />
                          </div>
                        </div>

                        <span className="font-semibold text-amber-600">
                          ₹{Number(item.amount).toLocaleString("en-IN")}
                        </span>
                      </div>

                      {Number(item.amount) > 0 && (
                        <p className="mt-1 text-right text-xs italic text-blue-600">
                          {convertToWords(Number(item.amount))}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                )}
              </div>

              {/* Pending Authorization */}
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <button
                  type="button"
                  onClick={() => togglePanel("authorization")}
                  aria-expanded={openPanels.authorization}
                  className={`flex w-full items-center gap-3 text-left ${openPanels.authorization ? "mb-5" : ""}`}
                >
                  <div className="rounded-2xl bg-rose-500 p-3">
                    <ShieldCheck className="h-5 w-5 text-white" />
                  </div>

                  <h2 className="flex-1 text-lg font-semibold text-slate-800">
                    Pending Authorization FR&apos;s
                  </h2>

                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-600">
                    {pendingAuthorizationFRs.length}
                  </span>

                  <ChevronDown
                    className={`h-5 w-5 text-slate-500 transition-transform duration-200 ${openPanels.authorization ? "rotate-180" : ""}`}
                  />
                </button>

                {openPanels.authorization && (
                <div className="space-y-3">
                  {pendingAuthorizationFRs.length === 0 && (
                    <p className="text-sm text-slate-500">
                      No pending authorizations
                    </p>
                  )}

                  {pendingAuthorizationFRs.map((item: FundRequestItem) => (
                    <div
                      key={item._id}
                      className="rounded-2xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">{item.frNo}</p>

                          <div className="text-sm text-slate-500">
                            <PersonName name={item.requestedBy} photo={item.requestedByPhoto} size="xs" />
                          </div>
                        </div>

                        <span className="font-semibold text-rose-600">
                          ₹{Number(item.amount).toLocaleString("en-IN")}
                        </span>
                      </div>

                      {Number(item.amount) > 0 && (
                        <p className="mt-1 text-right text-xs italic text-blue-600">
                          {convertToWords(Number(item.amount))}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Column */}
        {userModules.includes("receivables") && (
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <button
              type="button"
              onClick={() => togglePanel("receivables")}
              aria-expanded={openPanels.receivables}
              className={`flex w-full items-center gap-3 text-left ${openPanels.receivables ? "mb-5" : ""}`}
            >
              <div className="rounded-2xl bg-red-500 p-3">
                <AlertTriangle className="h-5 w-5 text-white" />
              </div>

              <h2 className="flex-1 text-lg font-semibold text-slate-800">
                Pending Receivables
              </h2>

              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-medium text-slate-600">
                {pendingReceivables.length}
              </span>

              <ChevronDown
                className={`h-5 w-5 text-slate-500 transition-transform duration-200 ${openPanels.receivables ? "rotate-180" : ""}`}
              />
            </button>

            {openPanels.receivables && (
            <div className="space-y-4">
              {pendingReceivables.length === 0 && (
                <p className="text-sm text-slate-500">No pending receivables</p>
              )}

              {pendingReceivables.map((item: ReceivableItem) => (
                <div
                  key={item._id}
                  className="rounded-2xl border border-red-100 bg-red-50 p-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-slate-800">
                        {item.paymentFrom}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {item.invoiceNumber}
                      </p>
                    </div>

                    <span className="font-bold text-red-600">
                      ₹{Number(item.balanceReceivableAmount || 0).toFixed(2)}
                    </span>
                  </div>

                  {Number(item.balanceReceivableAmount || 0) > 0 && (
                    <p className="mt-1 text-right text-xs italic text-blue-600">
                      {convertToWords(Number(item.balanceReceivableAmount || 0))}
                    </p>
                  )}

                  <div className="mt-3 flex items-center gap-2 text-sm text-red-600">
                    <Clock3 className="h-4 w-4" />
                    Due Date: {item.dueDate
                      ? new Date(item.dueDate).toLocaleDateString()
                      : "No due date"}
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DashboardCard({
  title,
  icon: Icon,
  iconBg,
  children,
  className = "xl:col-span-2",
}: DashboardCardProps) {
  return (
    <div className={`rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${className}`}>
      <div className="mb-5 flex items-center gap-3">
        <div className={`rounded-2xl p-3 ${iconBg}`}>
          <Icon className="h-6 w-6 text-white" />
        </div>

        <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
      </div>

      <div className="space-y-3">{children}</div>
    </div>
  );
}

function StatItem({ icon: Icon, label, value, color, moduleType, moduleName, onSelect, rawAmount }: StatItemProps) {
  const handleClick = () => {
    if (onSelect && moduleName && moduleType) {
      onSelect(moduleName, moduleType);
    }
  };

  const words =
    typeof rawAmount === "number" && rawAmount > 0
      ? convertToWords(rawAmount)
      : "";

  return (
    <div
      onClick={handleClick}
      className={`rounded-2xl border border-slate-200 bg-slate-50 p-3 ${
        onSelect ? "cursor-pointer transition-all duration-200 hover:bg-slate-100 hover:shadow-md hover:-translate-y-0.5" : ""
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`rounded-xl p-2 ${color}`}>
            <Icon className="h-4 w-4 text-white" />
          </div>

          <span className="text-sm font-medium text-slate-600">{label}</span>
        </div>

        <span className="text-sm font-bold text-slate-800">{value}</span>
      </div>

      {words && (
        <p className="mt-1.5 text-right text-xs italic leading-snug text-blue-600">
          {words}
        </p>
      )}
    </div>
  );
}

function ListViewModal({
  moduleName,
  moduleType,
  data,
  loading,
  onClose,
}: {
  moduleName: string;
  moduleType: string;
  data: ListItemData[];
  loading: boolean;
  onClose: () => void;
}) {
  const handleExportToExcel = () => {
    const columns = getColumns();
    const exportData = data.map((item) => {
      const row: Record<string, any> = {};
      columns.forEach((col) => {
        const value = item[col.field];
        if (typeof value === "number" && col.field.toLowerCase().includes("amount")) {
          row[col.label] = value;
        } else if (col.field === "dueDate" || col.field.includes("Date")) {
          row[col.label] = value ? new Date(value).toLocaleDateString() : "";
        } else {
          row[col.label] = value || "";
        }
      });
      return row;
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, moduleType);

    const fileName = `${moduleType.replace(/ /g, "_")}_${moduleName.replace("-", "_")}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  const getDisplayValue = (item: ListItemData, field: string) => {
    const value = item[field];
    if (typeof value === "number" && field.toLowerCase().includes("amount")) {
      return `₹${value.toFixed(2)}`;
    }
    if (field === "dueDate" || field.includes("Date")) {
      return new Date(value).toLocaleDateString();
    }
    return value || "—";
  };

  const getColumns = (): { field: string; label: string }[] => {
    if (moduleName === "receivables") {
      return [
        { field: "paymentFrom", label: "Payment From" },
        { field: "invoiceNo", label: "Invoice No" },
        { field: "balanceReceivableAmount", label: "Balance Amount" },
        { field: "dueDate", label: "Due Date" },
        { field: "status", label: "Status" },
      ];
    } else if (moduleName === "payments") {
      return [
        { field: "paymentTo", label: "Payment To" },
        { field: "requestNo", label: "Request No" },
        { field: "balanceAmount", label: "Balance Amount" },
        { field: "dueDate", label: "Due Date" },
        { field: "status", label: "Status" },
      ];
    } else if (moduleName === "work-orders" || moduleName === "amc-work-orders") {
      return [
        { field: "woNo", label: "WO No" },
        { field: "woTitle", label: "WO Title" },
        { field: "vertical", label: "Vertical" },
        { field: "status", label: "Status" },
        { field: "createdAt", label: "Created" },
      ];
    } else if (moduleName === "employees") {
      return [
        { field: "empId", label: "Employee ID" },
        { field: "name", label: "Name" },
        { field: "designation", label: "Designation" },
        { field: "phone", label: "Phone" },
        { field: "createdAt", label: "Joined" },
      ];
    } else if (moduleName === "clients") {
      return [
        { field: "client", label: "Client Name" },
        { field: "emailId", label: "Email" },
        { field: "phone", label: "Phone" },
        { field: "state", label: "State" },
        { field: "createdAt", label: "Created" },
      ];
    } else if (moduleName === "tenders") {
      return [
        { field: "tenderNo", label: "Tender No" },
        { field: "description", label: "Description" },
        { field: "position", label: "Position" },
        { field: "status", label: "Status" },
        { field: "tenderDate", label: "Date" },
      ];
    } else if (moduleName === "users") {
      return [
        { field: "employeeName", label: "Employee Name" },
        { field: "username", label: "Username" },
        { field: "role", label: "Role" },
        { field: "status", label: "Status" },
        { field: "createdAt", label: "Created" },
      ];
    } else if (moduleName === "organizations") {
      return [
        { field: "orgId", label: "Organization ID" },
        { field: "orgName", label: "Organization Name" },
        { field: "contactName", label: "Contact Name" },
        { field: "email", label: "Email" },
        { field: "phone", label: "Phone" },
      ];
    }
    return [];
  };

  const columns = getColumns();

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/50 transition-opacity duration-200"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl transition-all duration-300">
          {/* Modal Header */}
          <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-800">
                {moduleType} {moduleName.replace("-", " ")}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Showing {data.length} item{data.length !== 1 ? "s" : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleExportToExcel}
                disabled={data.length === 0}
                title="Export to Excel"
                className="rounded-lg p-2 transition-colors hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="h-6 w-6 text-slate-600" />
              </button>
              <button
                onClick={onClose}
                className="rounded-lg p-2 transition-colors hover:bg-slate-100"
              >
                <X className="h-6 w-6 text-slate-600" />
              </button>
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-cyan-700" />
              </div>
            ) : data.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No items found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50">
                      {columns.map((col) => (
                        <th
                          key={col.field}
                          className="px-4 py-3 text-left font-semibold text-slate-700"
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item, idx) => (
                      <tr
                        key={item._id || idx}
                        className="border-b border-slate-100 transition-colors hover:bg-slate-50"
                      >
                        {columns.map((col) => (
                          <td
                            key={col.field}
                            className="px-4 py-3 text-slate-600"
                          >
                            {getDisplayValue(item, col.field)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}