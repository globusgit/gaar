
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

interface Client {
  _id: string;
  client: string;
}

interface Props {
  orgId: string;
  value?: string;
  onSelect: (client: Client) => void;
  disabled?: boolean;
}

export default function ClientSearch({ orgId, value, onSelect, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;

    const delay = setTimeout(async () => {
      try {
        setLoading(true);
        // The search API expects the query parameter to be named "search".
        const res = await fetch(
          `/api/client/search?search=${encodeURIComponent(search)}&orgId=${encodeURIComponent(orgId)}`,
        );

        const data = await res.json();

        if (res.ok) {
          setClients(data.data || []);
        } else {
          setClients([]);
        }
      } catch (error) {
        console.error(error);
        setClients([]);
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
          className="h-auto min-h-9 w-full min-w-0 max-w-full shrink justify-between whitespace-normal py-2 text-left"
          disabled={disabled}
        >
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
            {value || "Search Client..."}
          </span>

          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[calc(100vw-2rem)] max-w-[600px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Search Client Name..."
            value={search}
            onValueChange={setSearch}
          />

          <CommandList>
            {loading && <div className="p-4 text-sm">Searching...</div>}

            {!loading && clients.length === 0 && (
              <CommandEmpty>No Client Found</CommandEmpty>
            )}

            <CommandGroup>
              {clients.map((client) => (
                <CommandItem
                  key={client._id}
                  value={client.client}
                  onSelect={() => {
                    onSelect(client);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === client.client ? "opacity-100" : "opacity-0",
                    )}
                  />

                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium [overflow-wrap:anywhere]">{client.client}</span>
                    <span className="text-sm text-muted-foreground [overflow-wrap:anywhere]">
                      {client._id}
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
