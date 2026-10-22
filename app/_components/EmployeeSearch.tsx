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

type Props = {
  placeholder?: string;
  value?: string;
  /** Photo filename of the currently selected value, so the trigger can show it. */
  valuePhoto?: string | null;
  fetchUrl: (query: string) => string;
  onSelect: (item: any) => void;
  displayField?: string;
  error?: boolean;
};

export default function EmployeeSearch({
  placeholder = "Search...",
  value,
  valuePhoto,
  fetchUrl,
  onSelect,
  displayField = "name",
  error,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const delay = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await fetch(fetchUrl(search));

        if (!res.ok) {
          setList([]);
          return;
        }

        const data = await res.json();

        const result = Array.isArray(data)
          ? data
          : Array.isArray(data?.data)
            ? data.data
            : [];

        setList(result);
        setOpen(true);
      } catch {
        setList([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delay);
  }, [search, fetchUrl, open]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className={cn(
            "w-full justify-between gap-2",
            error && "border-red-500",
          )}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 text-left">
            {value ? (
              <PersonAvatar name={value} photo={valuePhoto} size="xs" />
            ) : null}
            <span className="min-w-0 flex-1 truncate">{value || placeholder}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[calc(100vw-2rem)] max-w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={placeholder}
            value={search}
            onValueChange={setSearch}
          />

          <CommandList>
            {loading && (
              <div className="p-4 text-sm text-muted-foreground">Searching...</div>
            )}

            <CommandEmpty>No results found</CommandEmpty>

            <CommandGroup>
              {list.map((item: any) => (
                <CommandItem
                  key={item._id}
                  value={item[displayField]}
                  onSelect={() => {
                    onSelect(item);
                    setOpen(false);
                    setSearch("");
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      search === item[displayField] ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <PersonAvatar
                    name={item[displayField]}
                    photo={item.photo}
                    size="sm"
                    className="mr-2"
                  />
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium [overflow-wrap:anywhere]">
                      {item[displayField]}
                    </span>
                    {(item.empId || item.designation) && (
                      <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                        {[item.empId, item.designation].filter(Boolean).join(" • ")}
                      </span>
                    )}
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