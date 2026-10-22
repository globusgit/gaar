"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
export default function PageBack() {
  const pathname = usePathname();
  // The Task Dashboard renders its own arrow inside its header.
  if (pathname === "/dashboard" || pathname === "/task-dashboard") return null;
  const segments = pathname.split("/").filter(Boolean);
  // Create/edit/detail routes return to their list, never to a form URL.
  const href = segments.length > 1 ? `/${segments[0]}` : "/dashboard";
  return <nav aria-label="Page navigation" className="px-2 pt-2 sm:px-3 lg:px-4">
    <Link href={href} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-cyan-950 hover:bg-cyan-50">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back
    </Link>
  </nav>;
}