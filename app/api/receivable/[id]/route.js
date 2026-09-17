import { financialUpdate, validMoney } from "@/lib/receivableCalculation";
import connectDB from "@/lib/mongoose";
import ReceivableInfo from "@/models/ReceivableInfo";
import { NextResponse } from "next/server";
import { requireAuth, requireOrgScope } from "@/lib/apiGuard";
import TransactionInfo from "@/models/TransactionInfo";
import { buildPersonPhotoMap, attachPersonPhotos, RECEIVABLE_PERSON_FIELDS } from "@/lib/personPhoto";

const SAFE_RECEIVABLE_UPDATE_FIELDS = [
  "enteredReceivableAmount",
  "receivableAmount",
  "baseAmount","gstAmount","gstDeduction","tdsDeduction","penaltyDeduction","otherDeduction",
  "description","type","paymentFrom","vertical","subVertical","woNo","woTitle","tenderNo","tenderDesc","state","dueDate","invoiceNo","invoiceDate","receivedDate","status",
];

export async function GET(req, { params }) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const { id } = await params;
  const data = await ReceivableInfo.findById(id);
  if (!data) {
    return NextResponse.json(
      { message: "Receivable info not found" },
      { status: 404 }
    );
  }

  const scope = await requireOrgScope(req, data.orgId, token.orgId);
  if (scope instanceof Response) return scope;

  const photoMap = await buildPersonPhotoMap(token.orgId);
  return NextResponse.json(attachPersonPhotos(data.toObject(), photoMap, RECEIVABLE_PERSON_FIELDS));
}

export async function PUT(req, { params }) {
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
  const { id } = await params;

  const existing = await ReceivableInfo.findById(id);
  if (!existing) {
    return NextResponse.json(
      { message: "Receivable info not found" },
      { status: 404 }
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
      { status: 409 }
    );
  }

  return NextResponse.json(
    { message: "Receivable updated successfully!", data: updated },
    { status: 200 }
  );
}

export async function DELETE(req, { params }) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const { id } = await params;

  const receivable = await ReceivableInfo.findById(id);
  if (!receivable) {
    return NextResponse.json(
      { message: "Receivable info not found" },
      { status: 404 }
    );
  }

  const scope = await requireOrgScope(req, receivable.orgId, token.orgId);
  if (scope instanceof Response) return scope;

  await TransactionInfo.deleteMany({
    orgId: receivable.orgId,
    entityType: "RECEIVABLE",
    entityId: id,
  });

  await ReceivableInfo.deleteOne({ _id: id, orgId: token.orgId });

  return NextResponse.json(
    { message: "Receivable deleted successfully!" },
    { status: 200 }
  );
}
