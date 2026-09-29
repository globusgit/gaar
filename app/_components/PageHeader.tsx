import type { ReactNode } from "react";

export default function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="relative bg-linear-to-r from-cyan-300 to-cyan-900 text-white text-center py-2 font-semibold rounded-md">
      {title}
      {action && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2">{action}</div>
      )}
    </div>
  )
}