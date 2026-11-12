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

interface User {
  _id: string;
  employeeName: string;
  username: string;
  role: string;
  name?: string;
  photo?: string | null;
}

interface Props {
  orgId: string;
  value?: string;
  /** Photo filename for the currently selected value, if known, so the trigger button can show it. */
  valuePhoto?: string | null;
  onSelect: (user: User) => void;
  placeholder?: string;
}

export default function UserSearch({ orgId, value, valuePhoto, onSelect, placeholder = "Search User..." }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const delay = setTimeout(async () => {
      try {
        setLoading(true);

        const params = new URLSearchParams({
          limit: "200",
          activeOnly: "true",
        });

        if (search) {
          params.set("search", search);
        }

        if (orgId) {
          params.set("orgId", orgId);
        }

        const userParams = new URLSearchParams({ limit: "200", activeOnly: "true" });
        if (search) {
          userParams.set("search", search);
        }
        if (orgId) {
          userParams.set("orgId", orgId);
        }

        const [employeeRes, userRes] = await Promise.all([
          fetch(`/api/employee/search?${params.toString()}`),
          fetch(`/api/user/search?${userParams.toString()}`),
        ]);
        const employeeData = employeeRes.ok ? await employeeRes.json() : { data: [] };
        const userData = userRes.ok ? await userRes.json() : { data: [] };

        const mappedEmployees = (employeeData.data || []).map((employee: any) => ({
          _id: employee._id,
          employeeName: employee.name || employee.employeeName || "",
          username: employee.phone || employee.empId || employee.email || "",
          role: employee.designation || "EMPLOYEE",
          photo: employee.photo || null,
        }));

        const mappedUsers = (userData.data || []).map((user: any) => ({
          _id: user._id,
          employeeName: user.employeeName || user.name || "",
          username: user.username || user.phone || user.email || "",
          role: user.role || "USER",
          photo: user.photo || null,
        }));

        const finalList = [...mappedEmployees, ...mappedUsers].filter(
          (item, index, arr) =>
            item.employeeName &&
            arr.findIndex((entry) => entry._id === item._id || entry.employeeName === item.employeeName) === index,
        );

        setUsers(finalList);
      } catch (error) {
        console.error(error);
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delay);
  }, [search, open, orgId]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          className="h-auto min-h-9 w-full min-w-0 max-w-full shrink justify-between gap-2 whitespace-normal py-2 text-left"
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 [overflow-wrap:anywhere]">
            {value ? <PersonAvatar name={value} photo={valuePhoto} size="xs" /> : null}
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
            placeholder="Search user..."
            value={search}
            onValueChange={setSearch}
          />

          <CommandList>
            {loading && (
              <div className="p-4 text-sm text-muted-foreground">Searching...</div>
            )}

            <CommandEmpty>No user found</CommandEmpty>

            <CommandGroup>
              {users.map((user) => (
                <CommandItem
                  key={user._id}
                  value={user.employeeName}
                  onSelect={() => {
                    onSelect(user);
                    setOpen(false);
                    setSearch("");
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === user.employeeName ? "opacity-100" : "opacity-0",
                    )}
                  />

                  <PersonAvatar name={user.employeeName} photo={user.photo} size="sm" className="mr-2" />

                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium [overflow-wrap:anywhere]">{user.employeeName}</span>
                    <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {user.username} • {user.role}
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