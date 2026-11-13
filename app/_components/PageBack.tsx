"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";

// Back link shown in the right corner of a page header (PageHeader, DataTable
// title, form headers...). Create/edit/detail routes return to their list,
// never to a form URL.
export default function PageBack() {
  const pathname = usePathname() ?? "";
  // The Dashboard is the landing page, and the Task Dashboard renders its own
  // arrow inside its header.
  if (pathname === "/dashboard" || pathname === "/task-dashboard") return null;
  const segments = pathname.split("/").filter(Boolean);
  const href = segments.length > 1 ? `/${segments[0]}` : "/dashboard";
  return (
    <Link
      href={href}
      aria-label="Back"
      title="Back"
      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-white/20 px-2.5 text-sm font-medium text-white transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">Back</span>
    </Link>
  );
}