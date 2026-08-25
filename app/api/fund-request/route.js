import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import PaymentInfo from "@/models/PaymentInfo";
import FundRequest from "@/models/FundRequest";
import Config from "@/models/Config";
import Employee from "@/models/Employee";
import { logActivity } from "@/lib/activityLog";
import { notifyOrg } from "@/lib/notification";
import { emailApproversForNewFundRequest } from "@/lib/email";
import { requireAuth, sanitizeRegex, sanitizeSortField } from "@/lib/apiGuard";

const SAFE_FR_CREATE_FIELDS = [
  "frType","paymentType","woNo","woTitle","amount","vertical","subVertical","paymentTo","requestedBy","isApproved","approvedBy","approvalDate","isAuthorized","authorizedBy","authorizationDate","requestedDate","paymentPriority","dueDate","state","tenderNo","tenderDesc","woDepartment","bgMaturityDate","description",
];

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
      const escapedSearch = sanitizeRegex(search);
      filter.$or = [
        { frNo: { $regex: escapedSearch, $options: "i" } },
        { state: { $regex: escapedSearch, $options: "i" } },
        { vertical: { $regex: escapedSearch, $options: "i" } },
        { subVertical: { $regex: escapedSearch, $options: "i" } },
        { description: { $regex: escapedSearch, $options: "i" } },
        { status: { $regex: escapedSearch, $options: "i" } },
        { paymentType: { $regex: escapedSearch, $options: "i" } },
        { frType: { $regex: escapedSearch, $options: "i" } },
        { paymentTo: { $regex: escapedSearch, $options: "i" } },
        { requestedBy: { $regex: escapedSearch, $options: "i" } },
        { amount: { $regex: escapedSearch, $options: "i" } },
        { tenderNo: { $regex: escapedSearch, $options: "i" } },
        { woNo: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const [frs, total] = await Promise.all([
      FundRequest.find(filter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit),

      FundRequest.countDocuments(filter),
    ]);

    return NextResponse.json({
      data: frs,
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
