"use client";

import { ReactNode, useEffect, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export type ReferenceValue = {
  number: string;
  description: string;
  vertical: string;
  subVertical: string;
  status: string;
  state: string;
};

export const EMPTY_REFERENCE: ReferenceValue = {
  number: "",
  description: "",
  vertical: "",
  subVertical: "",
  status: "",
  state: "",
};

// Colours / look copied from the TrakAgile Work-Order & Tender cards.
const REFERENCE_CARD_TONES = {
  workOrder: {
    card: "border-amber-300 bg-amber-50/40",
    header: "bg-amber-100 text-amber-900",
  },
  tender: {
    card: "border-violet-300 bg-violet-50/40",
    header: "bg-violet-100 text-violet-900",
  },
};

// Optional hover card that shows the full (wrapped) Work-Order / Tender number.
// When `enabled` is false, or nothing is selected yet, children render unchanged.
function HoverDetail({
  enabled,
  label,
  value,
  children,
}: {
  enabled: boolean;
  label: string;
  value: ReferenceValue;
  children: ReactNode;
}) {
  if (!enabled || !value.number) return <>{children}</>;
  return (
    <HoverCard openDelay={100} closeDelay={50}>
      <HoverCardTrigger asChild>
        <div className="min-w-0 flex-1">{children}</div>
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        collisionPadding={12}
        style={{ maxHeight: "var(--radix-hover-card-content-available-height)" }}
        className="w-72 max-w-[90vw] overflow-y-auto text-sm [overflow-wrap:anywhere]"
      >
        <div>
          <div className="text-xs font-medium text-muted-foreground">{label}</div>
          <div className="font-semibold whitespace-pre-wrap">{value.number}</div>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-foreground">{label}</Label>
      <div className="rounded-md border bg-muted/40 px-3 py-2 text-sm">{value || "-"}</div>
    </div>
  );
}

// Searchable Work-Order / Tender number picker. It uses the same search APIs
// the old Create Task page used, and still lets the user keep a typed value
// that is not in the list ("Use ...").
function ReferenceNumberPicker({
  tone,
  label,
  value,
  onChange,
  hoverDetails = false,
}: {
  tone: "workOrder" | "tender";
  label: string;
  value: ReferenceValue;
  onChange: (value: ReferenceValue) => void;
  hoverDetails?: boolean;
}) {
  const isWorkOrder = tone === "workOrder";
  const endpoint = isWorkOrder ? "/api/work-order/search" : "/api/tender/search";
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const param = isWorkOrder ? "search" : "q";
        const res = await fetch(`${endpoint}?${param}=${encodeURIComponent(search)}`, { cache: "no-store" });
        const json = await res.json();
        setItems(res.ok && Array.isArray(json.data) ? json.data : []);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [open, search, isWorkOrder, endpoint]);

  const numberOf = (item: any) => String(isWorkOrder ? item.woNo || "" : item.tenderNo || "");
  const descriptionOf = (item: any) =>
    String(isWorkOrder ? item.woTitle || item.description || "" : item.description || "");

  const choose = (item: any) => {
    onChange({
      ...value,
      number: numberOf(item),
      description: descriptionOf(item),
      vertical: String(item.vertical || value.vertical || ""),
      subVertical: String(item.subVertical || value.subVertical || ""),
      status: String(item.status || value.status || ""),
      state: String(item.state || value.state || ""),
    });
    setOpen(false);
    setSearch("");
  };

  const useTyped = () => {
    const typed = search.trim();
    if (!typed) return;
    onChange({ ...value, number: typed });
    setOpen(false);
    setSearch("");
  };

  return (
    <div className="flex items-center gap-1">
      <HoverDetail enabled={hoverDetails} label={label} value={value}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            className="h-9 w-full min-w-0 flex-1 justify-between bg-white font-normal"
          >
            <span className="truncate">{value.number || `Search ${label}...`}</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] min-w-[16rem] p-0">
          <Command shouldFilter={false}>
            <CommandInput placeholder={`Search ${label}...`} value={search} onValueChange={setSearch} />
            <CommandList>
              {loading && <div className="p-3 text-sm text-muted-foreground">Searching...</div>}
              {!loading && items.length === 0 && <CommandEmpty>No matching records found.</CommandEmpty>}
              <CommandGroup>
                {search.trim() && !items.some((item) => numberOf(item) === search.trim()) && (
                  <CommandItem value={`__use__:${search}`} onSelect={useTyped}>
                    <span className="text-xs">Use &quot;{search.trim()}&quot;</span>
                  </CommandItem>
                )}
                {items.map((item, index) => {
                  const no = numberOf(item);
                  const desc = descriptionOf(item);
                  return (
                    <CommandItem key={`${no}-${index}`} value={`${no}-${index}`} onSelect={() => choose(item)}>
                      <Check className={`mr-2 h-4 w-4 ${value.number === no ? "opacity-100" : "opacity-0"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{no}</span>
                        {desc && <span className="block truncate text-xs text-muted-foreground">{desc}</span>}
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      </HoverDetail>
      {value.number && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0"
          title={`Clear ${label}`}
          aria-label={`Clear ${label}`}
          onClick={() => onChange({ ...EMPTY_REFERENCE })}
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

// Small card for a Work-Order / Tender reference: Number + Status on the top
// row, with a large Description box underneath. Same look as TrakAgile.
export default function ReferenceDetailCard({
  title,
  numberLabel,
  tone,
  value,
  onChange,
  readOnly = false,
  stacked = false,
  hoverDetails = false,
}: {
  title: string;
  numberLabel: string;
  tone: keyof typeof REFERENCE_CARD_TONES;
  value: ReferenceValue;
  onChange?: (value: ReferenceValue) => void;
  readOnly?: boolean;
  /** Show the number and status fields one below another instead of side by side. */
  stacked?: boolean;
  /** Show a hover card with the full wrapped Work-Order / Tender data. */
  hoverDetails?: boolean;
}) {
  const styles = REFERENCE_CARD_TONES[tone];
  const set =
    (field: "description" | "status") =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange?.({ ...value, [field]: e.target.value });

  return (
    <div className={`min-w-0 overflow-hidden rounded-lg border ${styles.card}`}>
      <div className={`px-4 py-2 text-sm font-semibold ${styles.header}`}>{title}</div>
      <div className="space-y-4 p-4">
        <div className={`grid grid-cols-1 gap-3 ${stacked ? "" : "sm:grid-cols-2"}`}>
          {readOnly ? (
            <>
              <HoverDetail enabled={hoverDetails} label={numberLabel} value={value}>
                <ReadOnlyField label={numberLabel} value={value.number} />
              </HoverDetail>
              <ReadOnlyField label="Status" value={value.status} />
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label>{numberLabel}</Label>
                <ReferenceNumberPicker
                  tone={tone}
                  label={numberLabel}
                  value={value}
                  hoverDetails={hoverDetails}
                  onChange={(next) => onChange?.(next)}
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Input placeholder="Status" value={value.status} onChange={set("status")} className="bg-white" />
              </div>
            </>
          )}
        </div>
        {readOnly ? (
          <ReadOnlyField
            label="Description"
            value={<div className="min-h-24 whitespace-pre-wrap">{value.description}</div>}
          />
        ) : (
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              placeholder="Description"
              rows={5}
              value={value.description}
              onChange={set("description")}
              className="min-h-28 bg-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}