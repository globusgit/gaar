import mongoose from "mongoose";

/**
 * Saved vendors (used when a Fund Request's "Payment To Type" is "Vendors").
 * The bank details are stored against the vendor name so they can be
 * fetched automatically the next time that vendor is selected.
 */
const VendorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    // lower-cased, whitespace-collapsed name used to keep vendors unique per org
    nameKey: {
      type: String,
      required: true,
    },
    bankName: { type: String, default: "" },
    accountNo: { type: String, default: "" },
    branchName: { type: String, default: "" },
    ifsc: { type: String, default: "" },
    orgId: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
);

VendorSchema.index({ orgId: 1, nameKey: 1 }, { unique: true });
VendorSchema.index({ orgId: 1, name: 1 });

export default mongoose.models.Vendor ||
  mongoose.model("Vendor", VendorSchema);