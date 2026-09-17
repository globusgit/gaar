import type { ReactNode } from "react";

type PreviewField = {
  label: string;
  value: ReactNode;
};

interface RecordHoverPreviewProps {
  title: ReactNode;
  subtitle?: ReactNode;
  description?: ReactNode;
  /** Label shown above `description`. Defaults to "Description" (unchanged for existing callers). */
  descriptionLabel?: ReactNode;
  fields: PreviewField[];
}

export function RecordHoverPreview({
  title,
  subtitle,
  description,
  descriptionLabel = "Description",
  fields,
}: RecordHoverPreviewProps) {
  return (
    <div className="max-h-[70vh] space-y-4 overflow-y-auto pr-1 [overflow-wrap:anywhere]">
      <div className="mb-3 border-b pb-3">
        <h3 className="text-lg font-bold text-cyan-900">{title || "-"}</h3>
        {subtitle ? (
          <div className="text-sm text-muted-foreground">{subtitle}</div>
        ) : null}
      </div>

      {description ? (
        <div>
          <div className="mb-1 text-xs text-muted-foreground">{descriptionLabel}</div>
          <div className="whitespace-pre-wrap text-sm text-slate-600">{description}</div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.label} className="min-w-0">
            <div className="text-muted-foreground">{field.label}</div>
            <div className="font-medium">{field.value ?? "-"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
