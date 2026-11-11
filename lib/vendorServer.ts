import Vendor from "@/models/Vendor";
import {
  normalizeVendorName,
  vendorNameKey,
  type VendorBank,
} from "@/lib/vendorBank";

/**
 * Creates the vendor if it does not exist for this org, otherwise replaces
 * its saved bank details. Vendor names are matched case-insensitively.
 */
export async function upsertVendor(orgId: string, name: string, bank: VendorBank) {
  const cleanName = normalizeVendorName(name);
  const nameKey = vendorNameKey(name);
  if (!orgId || !nameKey) return null;

  return Vendor.findOneAndUpdate(
    { orgId, nameKey },
    {
      $set: {
        bankName: bank.bankName,
        accountNo: bank.accountNo,
        branchName: bank.branchName,
        ifsc: bank.ifsc,
      },
      $setOnInsert: { name: cleanName },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
}