import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import PaymentInfo from "@/models/PaymentInfo";
import FundRequest from "@/models/FundRequest";
import Config from "@/models/Config";
import Employee from "@/models/Employee";
import { logActivity } from "@/lib/activityLog";
import { notifyOrg } from "@/lib/notification";
import { emailApproversForNewFundRequest } from "@/lib/email";
import { requireAuth, sanitizeSortField, buildSearchOr } from "@/lib/apiGuard";
import { buildPersonPhotoMap, attachPersonPhotosToList, FUND_REQUEST_PERSON_FIELDS } from "@/lib/personPhoto";
import { VENDOR_TYPE, cleanVendorBank, validateVendorBank, normalizeVendorName } from "@/lib/vendorBank";
import { upsertVendor } from "@/lib/vendorServer";

const SAFE_FR_CREATE_FIELDS = [
  "frType","paymentType","woNo","woTitle","amount","vertical","subVertical","paymentTo","paymentToType","requestedBy","isApproved","approvedBy","approvalDate","isAuthorized","authorizedBy","authorizationDate","requestedDate","paymentPriority","dueDate","invoiceNo","invoiceDate","state","tenderNo","tenderDesc","woDepartment","bgMaturityDate","description",
  "baseAmount","gstAmount","gstDeduction","tdsDeduction","penaltyDeduction","otherDeduction",
  "vendorBankName","vendorAccountNo","vendorBranchName","vendorIfsc",
];

const FR_SEARCH_FIELDS = {
  stringFields: [
    "frNo","description","frType","paymentType","woNo","woTitle","vertical",
    "subVertical","paymentTo","requestedBy","approvedBy","authorizedBy",
    "status","paymentPriority","state","tenderNo","tenderDesc","woDepartment","invoiceNo",
  ],
  numberFields: ["amount"],
  dateFields: ["requestedDate","approvalDate","authorizationDate","dueDate","bgMaturityDate","invoiceDate"],
};

export async function GET(req) {
  try {
    await connectDB();

    const { searchParams } = new URL(req.url);

    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 10;
    const skip = (page - 1) * limit;

    const search = searchParams.get("search") || "";

    const sortField = sanitizeSortField(searchParams.get("sortField") || "createdAt");
    const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const employee = await Employee.findOne({
      $or: [
        { empId: token.username },
        { phone: token.username },
      ],
      orgId: token.orgId,
    }).lean();

    let filter = { orgId: token.orgId };

    const isAdmin = token.role === "ADMIN" || token.role === "SYS_ADMIN";

    if (!isAdmin) {
      if (!employee) {
        return NextResponse.json({ data: [], total: 0, page, limit, totalPages: 0 });
      }
      filter.requestedById = employee._id;
    } else {
      const scope = searchParams.get("scope") || "all";

      if (scope === "mine") {
        if (!employee) {
          return NextResponse.json({ data: [], total: 0, page, limit, totalPages: 0 });
        }
        filter.requestedById = employee._id;
      }
    }

    if (search) {
      filter.$or = buildSearchOr(search, FR_SEARCH_FIELDS);
    }

    const [frs, total] = await Promise.all([
      FundRequest.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit),

      FundRequest.countDocuments(filter),
    ]);

    const photoMap = await buildPersonPhotoMap(token.orgId);
    const data = attachPersonPhotosToList(frs, photoMap, FUND_REQUEST_PERSON_FIELDS);

    return NextResponse.json({
      data,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function POST(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const body = await req.json();

    let config = await Config.findOne({ name: "FR Count", orgId: token.orgId });

    if (!config) {
      config = await Config.create({
        name: "FR Count",
        value: "1",
        orgId: token.orgId,
      });
    }

    const frNo = "FR" + config.value.toString();

    const data = {};
    for (const f of SAFE_FR_CREATE_FIELDS) {
      if (body[f] !== undefined) data[f] = body[f];
    }
    // Vendors: validate + normalise the bank details (otherwise never store them)
    let vendorBank = null;
    if (data.paymentToType === VENDOR_TYPE) {
      data.paymentTo = normalizeVendorName(data.paymentTo);
      if (!data.paymentTo) {
        return NextResponse.json({ message: "Vendor Name is required" }, { status: 400 });
      }
      vendorBank = cleanVendorBank({
        bankName: data.vendorBankName,
        accountNo: data.vendorAccountNo,
        branchName: data.vendorBranchName,
        ifsc: data.vendorIfsc,
      });
      const bankError = validateVendorBank(vendorBank);
      if (bankError) {
        return NextResponse.json({ message: bankError }, { status: 400 });
      }
      data.vendorBankName = vendorBank.bankName;
      data.vendorAccountNo = vendorBank.accountNo;
      data.vendorBranchName = vendorBank.branchName;
      data.vendorIfsc = vendorBank.ifsc;
    } else {
      delete data.vendorBankName;
      delete data.vendorAccountNo;
      delete data.vendorBranchName;
      delete data.vendorIfsc;
    }

    data.orgId = token.orgId;
    data.frNo = frNo;
    data.status = "Pending Approval";
    data.requestedDate = new Date();

    const employee = await Employee.findOne({
      $or: [
        { empId: token.username },
        { phone: token.username },
      ],
      orgId: token.orgId,
    }).lean();

    if (employee) {
      data.requestedById = employee._id;
    }

    const fr = await FundRequest.create(data);

    // Save the vendor (name + bank details) so it can be fetched next time
    if (fr && vendorBank) {
      try {
        await upsertVendor(token.orgId, data.paymentTo, vendorBank);
      } catch (vendorError) {
        console.error("Vendor save error:", vendorError);
      }
    }

    if (fr) {
      let frCount = parseInt(config.value, 10) + 1;
      await Config.findOneAndUpdate(
        { name: "FR Count", orgId: token.orgId },
        { value: frCount.toString() },
      );
    }

    await logActivity({
      activity: "Fund Request Created",
      description: `Fund Request ${fr.frNo} was created`,
      entity: "FundRequest",
      entityId: fr._id.toString(),
      orgId: fr.orgId,
      req: req,
    });

    await notifyOrg(
      fr.orgId,
      "Fund request created",
      `Fund Request ${fr.frNo} was submitted for approval.`,
      "info"
    );

    await emailApproversForNewFundRequest(
      fr,
      process.env.NEXT_PUBLIC_API_BASE_URL || new URL(req.url).origin,
    );

    return NextResponse.json(
      { message: "Fund Request successfully submitted!", data: fr },
      { status: 201 },
    );
  } catch (err) {
    console.error("Fund request creation error:", err);
    if (err?.code === 11000) {
      return NextResponse.json(
        { message: "Fund request number already exists. Please retry." },
        { status: 409 },
      );
    }
    if (err?.name === "ValidationError") {
      return NextResponse.json(
        { message: Object.values(err.errors).map((item) => item.message).join(", ") },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { message: "Unable to create fund request. Please verify the required fields." },
      { status: 500 }
    );
  }
}