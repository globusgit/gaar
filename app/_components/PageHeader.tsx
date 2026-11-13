import type { ReactNode } from "react";
import PageBack from "@/app/_components/PageBack";

export default function PageHeader({
  title,
  action,
  left,
}: {
  title: string;
  action?: ReactNode;
  /** Optional content pinned to the left corner of the header (hidden on very small screens). */
  left?: ReactNode;
}) {
  return (
    // Sticky: the header stays at the top while the page content scrolls.
    <div className="sticky top-0 z-30 bg-linear-to-r from-cyan-300 to-cyan-900 text-white text-center py-2 px-14 sm:px-20 font-semibold rounded-md shadow-md">
      {left && (
        <div className="absolute left-3 top-1/2 hidden max-w-[32%] -translate-y-1/2 flex-col items-start text-left text-xs font-medium leading-tight sm:flex">
          {left}
        </div>
      )}
      {title}
      {/* Right corner: a page-specific action when given, otherwise the Back button. */}
      <div className="absolute right-2 top-1/2 -translate-y-1/2">
        {action ?? <PageBack />}
      </div>
    </div>
  )
}