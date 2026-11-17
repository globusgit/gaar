"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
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
import { Input } from "@/components/ui/input";

type SearchableSelectProps = {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  onAddNew?: (name: string) => void | Promise<void>;
  placeholder?: string;
  disabled?: boolean;
  disabledMessage?: string;
  // Optional "All ..." entry shown at the top of the list (e.g. "All Verticals").
  // Selecting it clears the value (onChange("")). When omitted, nothing changes.
  allLabel?: string;
};

export default function SearchableSelect({
  options,
  value,
  onChange,
  onAddNew,
  placeholder = "Select...",
  disabled = false,
  disabledMessage,
  allLabel,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [open]);

  // Guard against non-string entries so one bad option can never crash the list.
  const safeOptions = (options ?? []).filter(
    (option): option is string => typeof option === "string",
  );

  const filtered = safeOptions.filter((option) =>
    option.toLowerCase().includes(search.toLowerCase()),
  );

  const showAllOption =
    !!allLabel && (!search || allLabel.toLowerCase().includes(search.toLowerCase()));

  const showAddNew = onAddNew && search && !safeOptions.some((o) => o.toLowerCase() === search.toLowerCase());

  const handleAddNew = async () => {
    if (!onAddNew || !search.trim()) return;
    setAdding(true);
    try {
      await onAddNew(search.trim());
      setSearch("");
    } catch (err) {
      console.error(err);
    } finally {
      setAdding(false);
    }
  };

  if (disabled) {
    return (
      <div>
        <Button variant="outline" className="w-full justify-between" disabled>
          {placeholder}
        </Button>
        {disabledMessage && <p className="mt-1 text-xs text-muted-foreground">{disabledMessage}</p>}
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className="w-full justify-between"
        >
          {value || placeholder}
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[calc(100vw-2rem)] max-w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            ref={inputRef}
            placeholder={placeholder}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>
              {showAddNew ? (
                <div className="flex flex-col gap-2 p-2">
                  <span className="text-xs text-muted-foreground">No match found.</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full"
                    onClick={handleAddNew}
                    disabled={adding}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add &quot;{search}&quot;
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">No match found.</span>
              )}
            </CommandEmpty>
            <CommandGroup>
              {showAllOption && (
                <CommandItem
                  key="__all__"
                  value="__all__"
                  onSelect={() => {
                    onChange("");
                    setSearch("");
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      !value ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {allLabel}
                </CommandItem>
              )}
              {filtered.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={() => {
                    onChange(option);
                    setSearch("");
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === option ? "opacity-100" : "opacity-0",
                    )}
                  />
                  {option}
                </CommandItem>
              ))}
              {showAddNew && (
                <CommandItem
                  key="__add_new__"
                  value={`__add_new__:${search}`}
                  onSelect={() => {
                    handleAddNew();
                    setOpen(false);
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add &quot;{search}&quot;
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}