"use client";

import { useEffect, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PersonAvatar } from "@/app/_components/PersonAvatar";

interface PaymentTo {
  _id: string;
  name: string;
  type: string;
  photo?: string | null;
}

interface Props {
  orgId: string;
  value?: string;
  /** Photo filename for the currently selected value, if known, so the trigger button can show it. */
  valuePhoto?: string | null;
  onSelect: (payTo: PaymentTo) => void;
  placeholder?: string;
  /** Restrict results to only Employees or only Clients. Leave unset to search both (previous behavior). */
  restrictType?: "Employee" | "Client" | "";
  /** Disable the search (e.g. until the person picks a Payment To Type). */
  disabled?: boolean;
  /**
   * The type of the currently selected `value`, if known ("Employee" |
   * "Client"). When it's "Client", the trigger button won't show a person
   * avatar next to the name (Clients aren't people and don't have photos).
   * Leave unset to keep showing the avatar (previous behavior).
   */
  valueType?: "Employee" | "Client" | "";
}

export default function PaymentToSearch({
  orgId,
  value,
  valuePhoto,
  onSelect,
  placeholder = "Search Payment To...",
  restrictType = "",
  disabled = false,
  valueType = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<PaymentTo[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const delay = setTimeout(async () => {
      try {
        setLoading(true);
        const typeParam = restrictType ? `&type=${encodeURIComponent(restrictType)}` : "";
        const res = await fetch(
          `/api/payment-to/search?q=${encodeURIComponent(search)}&orgId=${orgId}${typeParam}`,
        );

        const data = await res.json();

        if (res.ok) {
          setResults(Array.isArray(data.data) ? data.data : []);
        } else {
          setResults([]);
        }
      } catch (error) {
        console.error(error);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delay);
  }, [search, open, orgId, restrictType]);

  const visibleResults = restrictType
    ? results.filter((item) => item.type === restrictType)
    : results;

  return (
    <Popover open={open && !disabled} onOpenChange={(next) => setOpen(disabled ? false : next)}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          disabled={disabled}
          className="h-auto min-h-9 w-full min-w-0 max-w-full shrink justify-between gap-2 whitespace-normal py-2 text-left"
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 [overflow-wrap:anywhere]">
            {value && valueType !== "Client" ? (
              <PersonAvatar name={value} photo={valuePhoto} size="xs" />
            ) : null}
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              {value || placeholder}
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[calc(100vw-2rem)] max-w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search..."
            value={search}
            onValueChange={setSearch}
          />

          <CommandList>
            {loading && (
              <div className="p-4 text-sm text-muted-foreground">Searching...</div>
            )}

            <CommandEmpty>No results found</CommandEmpty>

            <CommandGroup>
              {visibleResults.map((item) => (
                <CommandItem
                  key={item._id}
                  value={item.name}
                  onSelect={() => {
                    onSelect(item);
                    setOpen(false);
                    setSearch("");
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === item.name ? "opacity-100" : "opacity-0",
                    )}
                  />

                  {item.type === "Employee" ? (
                    <PersonAvatar name={item.name} photo={item.photo} size="sm" className="mr-2" />
                  ) : null}

                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium [overflow-wrap:anywhere]">{item.name}</span>
                    <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {item.type}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
