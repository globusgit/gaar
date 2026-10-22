"use client";

import { ReactNode, useEffect, useState } from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
}: {
  tone: "workOrder" | "tender";
  label: string;
  value: ReferenceValue;
  onChange: (value: ReferenceValue) => void;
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
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            className="h-9 min-w-0 flex-1 justify-between bg-white font-normal"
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
}: {
  title: string;
  numberLabel: string;
  tone: keyof typeof REFERENCE_CARD_TONES;
  value: ReferenceValue;
  onChange?: (value: ReferenceValue) => void;
  readOnly?: boolean;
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {readOnly ? (
            <>
              <ReadOnlyField label={numberLabel} value={value.number} />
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