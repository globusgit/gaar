"use client";

import { useEffect, useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  emptyVendorBank,
  hasAnyVendorBank,
  normalizeVendorName,
  vendorNameKey,
  type VendorBank,
} from "@/lib/vendorBank";

type SavedVendor = {
  _id: string;
  name: string;
  bankName?: string;
  accountNo?: string;
  branchName?: string;
  ifsc?: string;
};

type Props = {
  orgId: string;
  vendorName: string;
  bank: VendorBank;
  onChange: (next: { vendorName: string; bank: VendorBank }) => void;
  disabled?: boolean;
};

/**
 * "Vendor Name" + "Vendor Bank Details" fields for Fund Requests whose
 * Payment To Type is "Vendors".
 *
 * - Vendor Name: pick a saved vendor or add a new one by typing a new name.
 * - Picking a saved vendor loads its saved bank details automatically
 *   (shown read-only).
 * - "Modify Details" clears the bank fields so new details can be entered
 *   ("Cancel" restores the saved ones).
 * - The details are persisted against the vendor name by the API when the
 *   fund request is saved.
 *
 * Renders as a fragment so it drops straight into the pages' 2-column grids.
 */
export default function VendorFields({
  orgId,
  vendorName,
  bank,
  onChange,
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SavedVendor[]>([]);
  const [loading, setLoading] = useState(false);

  // bank fields are editable for a brand-new vendor, or after "Modify Details"
  const [editing, setEditing] = useState<boolean>(
    () => Boolean(vendorName) && !hasAnyVendorBank(bank),
  );
  const [isNew, setIsNew] = useState(false);
  const [original, setOriginal] = useState<VendorBank | null>(null);

  useEffect(() => {
    if (!vendorName) {
      setEditing(false);
      setIsNew(false);
      setOriginal(null);
    }
  }, [vendorName]);

  useEffect(() => {
    if (!open) return;

    const delay = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/vendor?q=${encodeURIComponent(search)}`);
        const data = await res.json();
        setResults(res.ok && Array.isArray(data.data) ? data.data : []);
      } catch (error) {
        console.error(error);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delay);
  }, [search, open, orgId]);

  const typedName = normalizeVendorName(search);
  const exactMatch = results.some((v) => vendorNameKey(v.name) === vendorNameKey(typedName));
  const canAddNew = typedName.length > 0 && !exactMatch;

  const selectExisting = (vendor: SavedVendor) => {
    onChange({
      vendorName: vendor.name,
      bank: {
        bankName: vendor.bankName || "",
        accountNo: vendor.accountNo || "",
        branchName: vendor.branchName || "",
        ifsc: vendor.ifsc || "",
      },
    });
    setIsNew(false);
    setOriginal(null);
    // a saved vendor with no bank details yet can be filled in straight away
    setEditing(!hasAnyVendorBank(vendor));
    setOpen(false);
    setSearch("");
  };

  const addNewVendor = () => {
    onChange({ vendorName: typedName, bank: emptyVendorBank() });
    setIsNew(true);
    setOriginal(null);
    setEditing(true);
    setOpen(false);
    setSearch("");
  };

  const startModify = () => {
    setOriginal(bank);
    onChange({ vendorName, bank: emptyVendorBank() });
    setEditing(true);
  };

  const cancelModify = () => {
    if (original) onChange({ vendorName, bank: original });
    setOriginal(null);
    setEditing(false);
  };

  const setField = (field: keyof VendorBank, value: string) =>
    onChange({
      vendorName,
      bank: { ...bank, [field]: field === "ifsc" ? value.toUpperCase() : value },
    });

  const fieldsLocked = disabled || !vendorName || !editing;

  const bankFields: { key: keyof VendorBank; label: string; placeholder: string; inputMode?: "numeric" }[] = [
    { key: "bankName", label: "Bank Name", placeholder: "Enter bank name" },
    { key: "accountNo", label: "Account No.", placeholder: "Enter account number", inputMode: "numeric" },
    { key: "branchName", label: "Branch Name", placeholder: "Enter branch name" },
    { key: "ifsc", label: "IFSC", placeholder: "e.g. SBIN0001234" },
  ];

  return (
    <>
      {/* VENDOR NAME */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700">Vendor Name</label>

        <Popover open={open && !disabled} onOpenChange={(next) => setOpen(disabled ? false : next)}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              disabled={disabled}
              className="h-auto min-h-9 w-full min-w-0 max-w-full shrink justify-between gap-2 whitespace-normal py-2 text-left"
            >
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                {vendorName || "Search or add vendor..."}
              </span>
              <ChevronsUpDown className="h-4 w-4 opacity-50" />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-[calc(100vw-2rem)] max-w-[400px] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Type vendor name..."
                value={search}
                onValueChange={setSearch}
              />

              <CommandList>
                {loading && (
                  <div className="p-4 text-sm text-muted-foreground">Searching...</div>
                )}

                {!loading && !canAddNew && results.length === 0 && (
                  <CommandEmpty>No saved vendors yet. Type a name to add one.</CommandEmpty>
                )}

                <CommandGroup>
                  {canAddNew && (
                    <CommandItem value={`__add__${typedName}`} onSelect={addNewVendor}>
                      <Plus className="mr-2 h-4 w-4" />
                      <span className="[overflow-wrap:anywhere]">
                        Add new vendor &quot;{typedName}&quot;
                      </span>
                    </CommandItem>
                  )}

                  {results.map((vendor) => (
                    <CommandItem
                      key={vendor._id}
                      value={vendor.name}
                      onSelect={() => selectExisting(vendor)}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          vendorNameKey(vendorName) === vendorNameKey(vendor.name)
                            ? "opacity-100"
                            : "opacity-0",
                        )}
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="font-medium [overflow-wrap:anywhere]">{vendor.name}</span>
                        {vendor.bankName ? (
                          <span className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                            {vendor.bankName}
                          </span>
                        ) : null}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      {/* VENDOR BANK DETAILS */}
      <div className="md:col-span-2 space-y-3 rounded-lg border bg-gray-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-semibold text-slate-700">Vendor Bank Details</label>

          <div className="flex gap-2">
            {vendorName && !editing && !disabled && (
              <Button type="button" variant="outline" size="sm" onClick={startModify}>
                Modify Details
              </Button>
            )}
            {editing && original && !disabled && (
              <Button type="button" variant="outline" size="sm" onClick={cancelModify}>
                Cancel
              </Button>
            )}
          </div>
        </div>

        {!vendorName ? (
          <p className="text-xs text-muted-foreground">
            Select or add a vendor to enter bank details.
          </p>
        ) : isNew ? (
          <p className="text-xs text-muted-foreground">
            New vendor. These bank details will be saved with &quot;{vendorName}&quot; when you save.
          </p>
        ) : editing ? (
          <p className="text-xs text-muted-foreground">
            Enter the new details. They will replace the saved bank details of this vendor when you save.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Saved details of this vendor. Use &quot;Modify Details&quot; to change them.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {bankFields.map((f) => (
            <div key={f.key} className="space-y-2">
              <label className="text-sm font-medium text-slate-700">{f.label}</label>
              <Input
                value={bank[f.key]}
                readOnly={fieldsLocked}
                disabled={disabled}
                inputMode={f.inputMode}
                placeholder={f.placeholder}
                className={fieldsLocked ? "bg-gray-100" : "bg-white"}
                onChange={(e) => setField(f.key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}