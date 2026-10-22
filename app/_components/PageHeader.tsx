import type { ReactNode } from "react";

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
    <div className="relative bg-linear-to-r from-cyan-300 to-cyan-900 text-white text-center py-2 font-semibold rounded-md">
      {left && (
        <div className="absolute left-3 top-1/2 hidden max-w-[32%] -translate-y-1/2 flex-col items-start text-left text-xs font-medium leading-tight sm:flex">
          {left}
        </div>
      )}
      {title}
      {action && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2">{action}</div>
      )}
    </div>
  )
}