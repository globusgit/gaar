/**
 * Pure helpers (no DB / server imports) for vendor bank details.
 * Safe to import from both client components and API routes.
 */

export const VENDOR_TYPE = "Vendors";

export type VendorBank = {
  bankName: string;
  accountNo: string;
  branchName: string;
  ifsc: string;
};

export const emptyVendorBank = (): VendorBank => ({
  bankName: "",
  accountNo: "",
  branchName: "",
  ifsc: "",
});

export function hasAnyVendorBank(bank: Partial<VendorBank> | null | undefined): boolean {
  if (!bank) return false;
  return Boolean(bank.bankName || bank.accountNo || bank.branchName || bank.ifsc);
}

const str = (value: unknown): string =>
  value === undefined || value === null ? "" : String(value);

/** Trims values, strips spaces from the account number, upper-cases the IFSC. */
export function cleanVendorBank(
  input: Partial<Record<keyof VendorBank, unknown>> | null | undefined,
): VendorBank {
  return {
    bankName: str(input?.bankName).trim().replace(/\s+/g, " "),
    accountNo: str(input?.accountNo).replace(/\s+/g, ""),
    branchName: str(input?.branchName).trim().replace(/\s+/g, " "),
    ifsc: str(input?.ifsc).replace(/\s+/g, "").toUpperCase(),
  };
}

/** Returns an error message, or null when the (cleaned) details are valid. */
export function validateVendorBank(bank: VendorBank): string | null {
  if (!bank.bankName) return "Bank Name is required for the vendor";
  if (!bank.accountNo) return "Account No. is required for the vendor";
  if (!/^\d{6,24}$/.test(bank.accountNo)) {
    return "Account No. must contain only digits (6 to 24 digits)";
  }
  if (!bank.branchName) return "Branch Name is required for the vendor";
  if (!bank.ifsc) return "IFSC is required for the vendor";
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifsc)) {
    return "Enter a valid 11-character IFSC (e.g. SBIN0001234)";
  }
  return null;
}

export function normalizeVendorName(name: unknown): string {
  return str(name).trim().replace(/\s+/g, " ");
}

export function vendorNameKey(name: unknown): string {
  return normalizeVendorName(name).toLowerCase();
}