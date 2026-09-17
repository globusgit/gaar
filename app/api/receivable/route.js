import { financialUpdate, validMoney } from "@/lib/receivableCalculation";
import connectDB from "@/lib/mongoose";
import ReceivableInfo from "@/models/ReceivableInfo";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activityLog";
import { notifyOrg } from "@/lib/notification";
import { requireAuth, requireOrgScope, sanitizeSortField, buildSearchOr } from "@/lib/apiGuard";
import { buildPersonPhotoMap, attachPersonPhotosToList, RECEIVABLE_PERSON_FIELDS } from "@/lib/personPhoto";

const RECEIVABLE_SEARCH_FIELDS = {
  stringFields: [
    "type","description","woNo","woTitle","vertical","subVertical",
    "paymentFrom","owner","status","invoiceNo","tenderNo","tenderDesc","state",
  ],
  numberFields: ["receivableAmount","balanceReceivableAmount","receivedAmount"],
  dateFields: ["receivedDate","invoiceDate","dueDate"],
};

const SAFE_RECEIVABLE_FIELDS = [
  "enteredReceivableAmount",
  "baseAmount","gstAmount","gstDeduction","tdsDeduction","penaltyDeduction","otherDeduction",
  "type","description","receivableAmount","woNo","woTitle","vertical","subVertical","paymentFrom","owner","status","receivedDate","invoiceNo","invoiceDate","dueDate","tenderNo","tenderDesc","state",
];

const SAFE_RECEIVABLE_UPDATE_FIELDS = [
  "enteredReceivableAmount",
  "receivableAmount",
  "baseAmount","gstAmount","gstDeduction","tdsDeduction","penaltyDeduction","otherDeduction",
  "description","type","paymentFrom","vertical","subVertical","woNo","woTitle","tenderNo","tenderDesc","state","dueDate","invoiceNo","invoiceDate","receivedDate","status",
];

export async function GET(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 20;
    const skip = (page - 1) * limit;

    const search = searchParams.get("search") || "";
    const sortField = sanitizeSortField(searchParams.get("sortField") || "createdAt");
    const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;

    const query = { orgId: token.orgId };

    if (search && search.length >= 3) {
      query.$or = buildSearchOr(search, RECEIVABLE_SEARCH_FIELDS);
    }

    const [receivables, total] = await Promise.all([
      ReceivableInfo.find(query)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit),
      ReceivableInfo.countDocuments(query),
    ]);

    const photoMap = await buildPersonPhotoMap(token.orgId);
    const data = attachPersonPhotosToList(receivables, photoMap, RECEIVABLE_PERSON_FIELDS);

    return NextResponse.json(
      {
        data,
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function POST(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const body = await req.json();
    for (const field of ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"]) {
      if (body[field] !== undefined) {
        if (!validMoney(body[field])) {
          return NextResponse.json({ message: "Enter non-negative amounts with at most two decimal places" }, { status: 400 });
        }
        body[field] = Number(body[field]);
      }
    }


    const receivableData = {};
    for (const f of SAFE_RECEIVABLE_FIELDS) {
      if (body[f] !== undefined) receivableData[f] = body[f];
    }
    receivableData.orgId = token.orgId;
    try {
      Object.assign(receivableData, financialUpdate(receivableData));
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    receivableData.receivedAmount = 0;

    const receivable = await ReceivableInfo.create(receivableData);

    await logActivity({
      activity: "Receivable Created",
      description: `Receivable for ${receivableData.paymentFrom} was created`,
      entity: "Receivable",
      entityId: receivable._id.toString(),
      orgId: receivable.orgId,
      req: req,
    });

    await notifyOrg(
      receivable.orgId,
      "Receivable created",
      `Receivable from ${receivableData.paymentFrom ?? "customer"} was created.`,
      "success"
    );

    return NextResponse.json(
      { message: "Receivable Info created successfully!", data: receivable },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}

export async function PUT(req) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const body = await req.json();
    for (const field of ["baseAmount", "gstAmount", "gstDeduction", "tdsDeduction", "penaltyDeduction", "otherDeduction"]) {
      if (body[field] !== undefined) {
        if (!validMoney(body[field])) {
          return NextResponse.json({ message: "Enter non-negative amounts with at most two decimal places" }, { status: 400 });
        }
        body[field] = Number(body[field]);
      }
    }

    const { id } = body;

    const existing = await ReceivableInfo.findById(id);
    if (!existing) {
      return NextResponse.json(
        { message: "Receivable Info not found!" },
        { status: 404 },
      );
    }

    const scope = await requireOrgScope(req, existing.orgId, token.orgId);
    if (scope instanceof Response) return scope;

    if (body.updatedAt !== undefined && new Date(body.updatedAt).getTime() !== existing.updatedAt.getTime()) {
      return NextResponse.json({ message: "This receivable changed. Reload before saving." }, { status: 409 });
    }

    const update = {};
    for (const f of SAFE_RECEIVABLE_UPDATE_FIELDS) {
      if (body[f] !== undefined) update[f] = body[f];
    }

    try {
      Object.assign(update, financialUpdate(update, existing.toObject()));
    } catch (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    const updated = await ReceivableInfo.findOneAndUpdate({ _id: id, orgId: token.orgId, updatedAt: existing.updatedAt, receivedAmount: existing.receivedAmount, receivableAmount: existing.receivableAmount }, update, {
      returnDocument: "after",
    });

    if (!updated) {
      return NextResponse.json(
        { message: "This receivable changed. Reload before saving." },
        { status: 409 },
      );
    }

    await logActivity({
      activity: "Receivable Updated",
      description: `Receivable ${updated._id} was updated`,
      entity: "Receivable",
      entityId: updated._id.toString(),
      orgId: updated.orgId,
      req: req,
    });

    return NextResponse.json(
      { message: "Receivable Info updated successfully!", data: updated },
      { status: 200 },
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 },
    );
  }
}
