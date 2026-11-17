"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useGuardedPush } from "./NavigationGuard";
import {
  LayoutDashboard,
  ReceiptText,
  IndianRupee,
  FileText,
  Users,
  User,
  Briefcase,
  Building2,
  Settings,
  ListChecks,
  Settings2,
  Shield,
  Sparkles,
  ChevronDown,
  BarChart3,
} from "lucide-react";
import { isDirectorDesignation } from "@/lib/userModules";

export const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", route: "/dashboard", module: "dashboard" },
  { icon: Building2, label: "Director Dashboard", route: "/director-dashboard", module: "director-dashboard" },
  { icon: ListChecks, label: "Tasks", route: "/tasks", module: "tasks" },
  { icon: ReceiptText, label: "Fund Requests", route: "/fund-request", module: "fund-request" },
  { icon: IndianRupee, label: "Payments", route: "/payments", module: "payments" },
  { icon: FileText, label: "Receivables", route: "/receivables", module: "receivables" },
  { icon: Users, label: "Employees", route: "/employees", module: "employees" },
  { icon: User, label: "Clients", route: "/clients", module: "clients" },
  { icon: Briefcase, label: "Work Orders", route: "/work-orders", module: "work-orders" },
  
  { icon: ListChecks, label: "Task Dashboard", route: "/task-dashboard", module: "task-dashboard" },
  { icon: FileText, label: "Tenders", route: "/tenders", module: "tenders" },
  { icon: BarChart3, label: "Reports", route: "/reports", module: "reports" },
  { icon: Building2, label: "Organizations", route: "/organizations", module: "organizations" },
  { icon: Users, label: "Users", route: "/users", module: "users" },
  { icon: Sparkles, label: "AI Assistant", route: "/ai", module: "ai" },
  { icon: Settings, label: "Settings", route: "/settings", module: "settings" },
  { icon: ListChecks, label: "Master Lists", route: "/settings/master-lists", module: "master-lists" },
  { icon: Settings2, label: "System Settings", route: "/settings/system", module: "system-settings" },
  { icon: Shield, label: "Audit Logs", route: "/settings/audit-logs", module: "audit-logs" },
];

const Links = ({ collapsed = false }: { collapsed?: boolean }) => {
  const { data: session, update: updateSession } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const guardedPush = useGuardedPush();
  const role = session?.user?.role;
  const jwtModules = session?.user?.modules || [];
  const jwtModulesKey = [...jwtModules].sort().join("|");
  const [userModules, setUserModules] = useState<string[]>(jwtModules);
  // The route guard below must not run until the modules have actually been
  // loaded. On a full page load (e.g. window.location.href, refresh, or a
  // pasted URL) this component mounts before the session exists, so the initial
  // state is an empty list. Redirecting on that empty list bounced users to
  // /dashboard from pages such as /tasks/create.
  const [modulesReady, setModulesReady] = useState(false);
  const [directorAccess, setDirectorAccess] = useState(false);
  const requestedSessionSignature = useRef<string | null>(null);
  // Directors get a "Dashboard" dropdown (GAAR Dashboard / Task Dashboard).
  // It stays closed until the Dashboard item is clicked.
  const [dashboardMenuOpen, setDashboardMenuOpen] = useState(false);

  useEffect(() => {
    if (!session?.user?.orgId) return;

    let isMounted = true;

    const fetchModules = async () => {
      try {
        const res = await fetch("/api/user/current");
        if (!res.ok) return;
        const data = await res.json();
        const modules = data?.data?.modules || [];
        if (isMounted) {
          setUserModules(modules);
          setDirectorAccess(data?.data?.role === "DIRECTOR" && data?.data?.status === "Active" && data?.data?.directorDashboardAccess === true && data?.data?.directorOrgIds?.length > 0);

          const databaseSignature = [...modules].sort().join("|");
          const userId = session.user.id || session.user.username || "current";
          const refreshSignature = `${userId}:${databaseSignature}`;

          if (
            databaseSignature !== jwtModulesKey &&
            requestedSessionSignature.current !== refreshSignature
          ) {
            requestedSessionSignature.current = refreshSignature;
            await updateSession();
          }
        }
      } catch (err) {
        console.error("Failed to fetch user modules:", err);
      } finally {
        // On any failure, fall back to the modules carried by the session.
        if (isMounted) {
          setUserModules((prev) => (prev.length > 0 ? prev : jwtModules));
          setModulesReady(true);
        }
      }
    };

    fetchModules();

    return () => {
      isMounted = false;
    };
  }, [jwtModulesKey, session?.user?.id, session?.user?.orgId, session?.user?.username, updateSession]);

  const isFullAccess = session?.user?.role === "SYS_ADMIN";

  useEffect(() => {
    if (!session?.user || !modulesReady) return;

    const allowedRoutes = menuItems
      .filter((item) => {
        if (item.module === "director-dashboard") return directorAccess;
        if (isFullAccess) return true;
        if (item.module && !userModules.includes(item.module)) return false;
        return true;
      })
      .map((item) => item.route);

    const isAllowed = allowedRoutes.some(
      (route) => pathname === route || pathname.startsWith(`${route}/`)
    );

    if (!isAllowed && pathname !== "/director-dashboard" && pathname !== "/" && !pathname.startsWith("/api")) {
      router.replace("/dashboard");
    }
  }, [session?.user, role, userModules, modulesReady, pathname, router, isFullAccess, directorAccess]);

  const menuModules = modulesReady ? userModules : jwtModules;

  const filteredMenu = menuItems.filter((item) => {
    if (!role) return false;

    if (item.module === "director-dashboard") return directorAccess;
    if (isFullAccess) return true;

    if (item.module && !menuModules.includes(item.module)) {
      return false;
    }

    return true;
  });

  // Director designation only: fold "Task Dashboard" into the Dashboard item as
  // a dropdown. Everyone else keeps the normal flat menu.
  const isDirectorUser = isDirectorDesignation(session?.user?.designation);
  const hasDashboardItem = filteredMenu.some((item) => item.module === "dashboard");
  const taskDashboardItem = filteredMenu.find((item) => item.module === "task-dashboard");
  const useDashboardDropdown = isDirectorUser && hasDashboardItem && !!taskDashboardItem;
  const onDashboardRoute = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const onTaskDashboardRoute = pathname === "/task-dashboard" || pathname.startsWith("/task-dashboard/");
  const dashboardGroupActive = onDashboardRoute || onTaskDashboardRoute;
  const dashboardMenuVisible = dashboardMenuOpen;

  const visibleMenu = useDashboardDropdown
    ? filteredMenu.filter((item) => item.module !== "task-dashboard")
    : filteredMenu;

  return (
    <nav aria-label="Main navigation" className="px-2">
      {visibleMenu.map((item) => {
        if (useDashboardDropdown && item.module === "dashboard") {
          const subItems = [
            { key: "gaar", label: "GAAR Dashboard", route: "/dashboard", icon: LayoutDashboard, active: onDashboardRoute },
            { key: "task", label: "Task Dashboard", route: "/task-dashboard", icon: ListChecks, active: onTaskDashboardRoute },
          ];
          return (
            <div key={item.label}>
              <button
                type="button"
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                aria-expanded={dashboardMenuVisible}
                onClick={() => {
                  if (dashboardGroupActive) {
                    setDashboardMenuOpen((open) => !open);
                    return;
                  }
                  // Default view is the GAAR dashboard.
                  setDashboardMenuOpen(true);
                  guardedPush("/dashboard");
                }}
                className={`mb-1 flex min-h-12 w-full cursor-pointer items-center rounded-lg py-3 text-left transition-all duration-200 ${
                  collapsed
                    ? "lg:justify-center lg:px-0"
                    : "justify-start gap-4 px-3"
                } ${
                  dashboardGroupActive
                    ? "bg-cyan-100 text-cyan-950 font-semibold"
                    : "text-white hover:bg-cyan-800 hover:text-white"
                }`}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                <span className={`min-w-0 flex-1 whitespace-normal break-words ${collapsed ? "lg:hidden" : "block"}`}>
                  {item.label}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${dashboardMenuVisible ? "rotate-180" : ""} ${collapsed ? "lg:hidden" : ""}`}
                />
              </button>
              {dashboardMenuVisible && (
                <div className={`mb-1 space-y-1 ${collapsed ? "lg:pl-0" : "pl-4"}`}>
                  {subItems.map((sub) => (
                    <Link
                      key={sub.key}
                      href={sub.route}
                      title={collapsed ? sub.label : undefined}
                      aria-label={collapsed ? sub.label : undefined}
                      className={`flex min-h-10 cursor-pointer items-center rounded-lg py-2 text-sm transition-all duration-200 ${
                        collapsed
                          ? "lg:justify-center lg:px-0"
                          : "justify-start gap-3 px-3"
                      } ${
                        sub.active
                          ? "bg-cyan-50 text-cyan-950 font-semibold"
                          : "text-white/90 hover:bg-cyan-800 hover:text-white"
                      }`}
                    >
                      <sub.icon className="h-4 w-4 shrink-0" />
                      <span className={`min-w-0 whitespace-normal break-words ${collapsed ? "lg:hidden" : "block"}`}>
                        {sub.label}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        }

        const isActive =
          pathname === item.route || pathname.startsWith(`${item.route}/`);
        return (
          <div key={item.label}>
            <Link
              href={item.route}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={`mb-1 flex min-h-12 cursor-pointer items-center rounded-lg py-3 transition-all duration-200 ${
                collapsed
                  ? "lg:justify-center lg:px-0"
                  : "justify-start gap-4 px-3"
              } ${
                isActive
                  ? "bg-cyan-100 text-cyan-950 font-semibold"
                  : "text-white hover:bg-cyan-800 hover:text-white"
              }`}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              <span className={`min-w-0 whitespace-normal break-words ${collapsed ? "lg:hidden" : "block"}`}>
                {item.label}
              </span>
            </Link>
          </div>
        );
      })}
    </nav>
  );
};

export default Links;