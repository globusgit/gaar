// FILE PATH: app/api/payment/route.js   (UPDATED - replace whole file)
// Copy everything below this line into the file at the path above.

import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import PaymentInfo from "@/models/PaymentInfo";
import TransactionInfo from "@/models/TransactionInfo";
import Employee from "@/models/Employee";
import { syncAuthorizedPayments } from "@/lib/authorizedPayments";
import { notifyOrg } from "@/lib/notification";
import { requireAuth, requireOrgScope, sanitizeSortField, buildSearchOr } from "@/lib/apiGuard";
import { buildPersonPhotoMap, attachPersonPhotos, FUND_REQUEST_PERSON_FIELDS } from "@/lib/personPhoto";

const PAYMENT_SEARCH_FIELDS = {
  stringFields: [
    "paymentType","frType","woNo","woTitle","tenderNo","tenderDesc","description",
    "vertical","subVertical","paymentTo","requestedBy","approvedBy","authorizedBy",
    "status","paymentPriority","requestNo","state","invoiceNo",
  ],
  numberFields: ["requestAmount","paidAmount","balanceAmount"],
  dateFields: ["requestedDate","approvedDate","authorizationDate","dueDate","paidDate","invoiceDate"],
};

const SAFE_PAYMENT_FIELDS = [
  "paymentType","frType","woNo","woTitle","tenderNo","tenderDesc","description","requestAmount","paidAmount","vertical","subVertical","paymentTo","requestedBy","isApproved","approvedBy","approvedDate","isAuthorized","authorizedBy","authorizationDate","status","requestedDate","paymentPriority","dueDate","paidDate","requestNo","state","requestedById","approvedById","authorizedById",
];

const SAFE_PAYMENT_UPDATE_FIELDS = [
  "description","paymentPriority","vertical","state","requestedBy","dueDate","paymentType","frType","woNo","woTitle","tenderNo","tenderDesc","paymentTo","requestNo","isApproved","approvedBy","approvedDate","isAuthorized","authorizedBy","authorizationDate","requestAmount","paidAmount","balanceAmount",
];

export async function GET(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const scope = await requireOrgScope(req, null, token.orgId);
  if (scope instanceof Response) return scope;

  await syncAuthorizedPayments(token.orgId);

  const { searchParams } = new URL(req.url);

  const search = searchParams.get("search") || "";
  const page = parseInt(searchParams.get("page")) || 1;
  const limit = parseInt(searchParams.get("limit")) || 10;

  const sortField = sanitizeSortField(searchParams.get("sortField") || "createdAt");
  const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;

  const skip = (page - 1) * limit;

  let query = { orgId: token.orgId };

  if (token.role !== "ADMIN" && token.role !== "SYS_ADMIN") {
    const employee = await Employee.findOne({
      $or: [
        { empId: token.username },
        { phone: token.username },
      ],
      orgId: token.orgId,
    }).lean();

    if (employee) {
      query.requestedById = employee._id;
    } else {
      query.requestedById = null;
    }
  }

  const status = searchParams.get("status") || "";
  if (status) {
    if (status === "Partially Paid" || status === "Partial") {
      query.status = { $in: ["Partially Paid", "Partial"] };
    } else {
      query.status = status;
    }
  }

  if (search && search.length >= 2) {
    query.$or = buildSearchOr(search, PAYMENT_SEARCH_FIELDS);
  }

  const [payments, total] = await Promise.all([
    PaymentInfo.find(query)
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(limit)
      .lean(),
    PaymentInfo.countDocuments(query),
  ]);

  const paymentIds = payments.map((payment) => payment._id.toString());
  const pendingCheques = paymentIds.length
    ? await TransactionInfo.find({
        orgId: token.orgId,
        entityType: "PAYMENT",
        entityId: { $in: paymentIds },
        chequeStatus: "Issued",
      })
        .sort({ createdAt: -1 })
        .select("_id entityId")
        .lean()
    : [];

  const pendingChequeByPayment = new Map();
  for (const cheque of pendingCheques) {
    if (!pendingChequeByPayment.has(cheque.entityId)) {
      pendingChequeByPayment.set(cheque.entityId, cheque._id.toString());
    }
  }

  const photoMap = await buildPersonPhotoMap(token.orgId);

  const data = payments.map((payment) => {
    const pendingChequeTransactionId =
      pendingChequeByPayment.get(payment._id.toString()) || null;

    return attachPersonPhotos(
      {
        ...payment,
        status: pendingChequeTransactionId ? "Cheque Issued" : payment.status,
        pendingChequeTransactionId,
      },
      photoMap,
      FUND_REQUEST_PERSON_FIELDS,
    );
  });

  return NextResponse.json({ data, total, totalPages: Math.ceil(total / limit), page, limit });
}

export async function POST(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const body = await req.json();

    const data = {};
    for (const f of SAFE_PAYMENT_FIELDS) {
      if (body[f] !== undefined) data[f] = body[f];
    }
    data.orgId = token.orgId;
    if (data.requestAmount && !data.balanceAmount) {
      data.balanceAmount = data.requestAmount - (data.paidAmount || 0);
    }

    const payment = await PaymentInfo.create(data);

    await notifyOrg(
      payment.orgId,
      "Payment created",
      `Payment of ₹${payment.requestAmount ?? ""} was created${payment.description ? ` (${payment.description})` : ""}.`,
      "success"
    );

    return NextResponse.json(
      { message: "Payment created successfully!", data: payment },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}

export async function DELETE(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "ID is required" },
        { status: 400 }
      );
    }

    const payment = await PaymentInfo.findById(id);
    if (!payment) {
      return NextResponse.json(
        { message: "Payment not found" },
        { status: 404 }
      );
    }

    const scope = await requireOrgScope(req, payment.orgId, token.orgId);
    if (scope instanceof Response) return scope;

    await PaymentInfo.deleteOne({ _id: id, orgId: token.orgId });

    return NextResponse.json(
      { message: "Payment deleted successfully!" },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}