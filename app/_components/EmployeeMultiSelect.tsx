"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { PersonAvatar } from "@/app/_components/PersonAvatar";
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

type Employee = { _id: string; empId: string; name: string; photo?: string };

type EmployeeMultiSelectProps = {
  employees: Employee[];
  selectedEmpIds: string[];
  onChange: (empIds: string[]) => void;
  placeholder?: string;
  /** Show avatars of the selected employees in the field and a hover card listing them. */
  showSelectedPreview?: boolean;
};

export default function EmployeeMultiSelect({
  employees,
  selectedEmpIds,
  onChange,
  placeholder = "Select employees...",
  showSelectedPreview = false,
}: EmployeeMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const selected = employees.filter((emp) => selectedEmpIds.includes(emp.empId));

  const toggle = (empId: string) => {
    onChange(
      selectedEmpIds.includes(empId)
        ? selectedEmpIds.filter((id) => id !== empId)
        : [...selectedEmpIds, empId],
    );
  };

  const filtered = employees.filter((emp) =>
    emp.name.toLowerCase().includes(search.toLowerCase()) ||
    emp.empId.toLowerCase().includes(search.toLowerCase()),
  );

  const triggerLabel = showSelectedPreview ? (
    selected.length === 0 ? (
      <span className="truncate text-left">{placeholder}</span>
    ) : selected.length === 1 ? (
      <span className="flex min-w-0 items-center gap-2 text-left">
        <PersonAvatar name={selected[0].name} photo={selected[0].photo} size="xs" />
        <span className="truncate">{selected[0].name}</span>
      </span>
    ) : (
      <span className="flex min-w-0 items-center gap-2 text-left">
        <span className="flex shrink-0 -space-x-2">
          {selected.slice(0, 3).map((emp) => (
            <PersonAvatar
              key={emp.empId}
              name={emp.name}
              photo={emp.photo}
              size="xs"
              className="ring-2 ring-white"
            />
          ))}
        </span>
        <span className="truncate">{selected.length} employees selected</span>
      </span>
    )
  ) : (
    <span className="truncate text-left">
      {selected.length === 0
        ? placeholder
        : selected.length === 1
          ? selected[0].name
          : `${selected.length} employees selected`}
    </span>
  );

  const field = (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setHoverOpen(false);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className="w-full justify-between min-h-10 h-auto"
        >
          {triggerLabel}
          <ChevronsUpDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[calc(100vw-2rem)] max-w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            ref={inputRef}
            placeholder="Search employees..."
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>No employees found.</CommandEmpty>
            <CommandGroup>
              {filtered.map((emp) => {
                const checked = selectedEmpIds.includes(emp.empId);
                return (
                  <CommandItem
                    key={emp._id}
                    value={emp.name}
                    onSelect={() => toggle(emp.empId)}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      readOnly
                      aria-label={`Assign to ${emp.name}`}
                      className="mr-2 h-4 w-4 shrink-0 cursor-pointer accent-cyan-900"
                    />
                    <img
                      src={
                        emp.photo && emp.photo !== "default-avatar.jpg"
                          ? `/api/files/employees/${encodeURIComponent(emp.photo)}`
                          : "/default-avatar.jpg"
                      }
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = "/default-avatar.jpg";
                      }}
                      alt=""
                      className="mr-3 h-9 w-9 shrink-0 rounded-full border object-cover"
                    />
                    <span className="min-w-0 flex-1 truncate">{emp.name}</span>
                    <span className="ml-2 shrink-0 text-xs text-muted-foreground">{emp.empId}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );

  if (!showSelectedPreview || selected.length === 0) return field;

  return (
    <HoverCard
      openDelay={100}
      closeDelay={50}
      open={hoverOpen && !open}
      onOpenChange={setHoverOpen}
    >
      <HoverCardTrigger asChild>
        <div className="w-full">{field}</div>
      </HoverCardTrigger>
      <HoverCardContent
        align="start"
        collisionPadding={12}
        style={{ maxHeight: "var(--radix-hover-card-content-available-height)" }}
        className="w-72 max-w-[90vw] overflow-y-auto p-2"
      >
        <div className="mb-1 px-1 text-xs font-medium text-muted-foreground">
          Assigned To ({selected.length})
        </div>
        <ul className="space-y-1">
          {selected.map((emp) => (
            <li key={emp.empId} className="flex items-center gap-2 rounded-md px-1 py-1">
              <PersonAvatar name={emp.name} photo={emp.photo} size="sm" />
              <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{emp.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{emp.empId}</span>
            </li>
          ))}
        </ul>
      </HoverCardContent>
    </HoverCard>
  );
}