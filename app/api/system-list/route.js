import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import SystemList from "@/models/SystemList";
import Client from "@/models/Client";
import Employee from "@/models/Employee";
import FundRequest from "@/models/FundRequest";
import Organization from "@/models/Organization";
import PaymentInfo from "@/models/PaymentInfo";
import ReceivableInfo from "@/models/ReceivableInfo";
import TenderInfo from "@/models/TenderInfo";
import TransactionInfo from "@/models/TransactionInfo";
import WorkOrder from "@/models/WorkOrder";
import { logActivity } from "@/lib/activityLog";
import { requireAuth } from "@/lib/apiGuard";

const MASTER_VALUE_TARGETS = {
  state: [[Client, "state"], [FundRequest, "state"], [PaymentInfo, "state"], [ReceivableInfo, "state"]],
  designation: [[Employee, "designation"], [Organization, "contactDesignation"]],
  vertical: [[FundRequest, "vertical"], [PaymentInfo, "vertical"], [ReceivableInfo, "vertical"], [TenderInfo, "vertical"], [WorkOrder, "vertical"]],
  priority: [[FundRequest, "paymentPriority"], [PaymentInfo, "paymentPriority"]],
  "payment type": [[FundRequest, "paymentType"], [PaymentInfo, "paymentType"]],
  "fr type": [[FundRequest, "frType"], [PaymentInfo, "frType"]],
  "tender status": [[TenderInfo, "status"]],
  position: [[TenderInfo, "position"]],
  "work order status": [[WorkOrder, "status"]],
  "payment status": [[PaymentInfo, "status"]],
  "industry type": [[Organization, "industryType"]],
  "org type": [[Organization, "orgType"]],
  "wo type": [[WorkOrder, "woType"]],
  "bg status": [[WorkOrder, "bgReceivedStatus"], [TenderInfo, "emdRefundStatus"], [TenderInfo, "bgRefundStatus"]],
  "receivable status": [[ReceivableInfo, "status"]],
  "receivable type": [[ReceivableInfo, "type"]],
  "transaction type": [[TransactionInfo, "txnType"]],
  "registration mode": [[Organization, "modeOfRegistration"]],
};

async function propagateMasterValueRename(item, newValue, orgId) {
  const listName = item.listName.trim().toLowerCase();
  const targets = MASTER_VALUE_TARGETS[listName];

  if (targets) {
    await Promise.all(
      targets.map(([Model, field]) => {
        const filter = { [field]: item.listItem };
        if (Model !== Organization) filter.orgId = orgId;
        return Model.updateMany(filter, { $set: { [field]: newValue } });
      }),
    );
    return;
  }

  // Sub-vertical lists use their parent vertical value as listName.
  await Promise.all(
    [FundRequest, PaymentInfo, ReceivableInfo, TenderInfo, WorkOrder].map((Model) =>
      Model.updateMany(
        { orgId, vertical: item.listName, subVertical: item.listItem },
        { $set: { subVertical: newValue } },
      ),
    ),
  );
}

export async function GET(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const listName = searchParams.get("listName");

    if (!listName) {
      return NextResponse.json({ data: [] }, { status: 200 });
    }

    const escapedName = listName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const query = {
      listName: { $regex: "^" + escapedName + "$", $options: "i" },
      orgId: token.orgId,
    };

    const systemLists = await SystemList.find(query);
    return NextResponse.json(
      {
        data: systemLists,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      },
    );
  } catch (err) {
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}

export async function POST(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();

    const body = await req.json();
    const { listName, listItem } = body;
    const orgId = token.orgId;

    if (!listItem || !listItem.trim()) {
      return NextResponse.json(
        { message: "List item is required" },
        { status: 400 }
      );
    }

    if (!listName || !listName.trim()) {
      return NextResponse.json(
        { message: "List name is required" },
        { status: 400 }
      );
    }

    const systemList = await SystemList.create({
      listName: listName.trim(),
      listItem: listItem.trim(),
      orgId,
      status: "Active",
    });

    await logActivity({
      activity: "Master List Item Added",
      description: `Item "${listItem}" added to ${listName}`,
      entity: "SystemList",
      entityId: systemList._id.toString(),
      orgId: orgId,
      req: req,
    });

    return NextResponse.json(
      { message: "System List created successfully!", data: systemList },
      { status: 201 }
    );
  } catch (err) {
    if (err.code === 11000) {
      return NextResponse.json(
        { message: "System List already exists!" },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}

export async function DELETE(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { message: "ID is required" },
        { status: 400 }
      );
    }

    const item = await SystemList.findOne({ _id: id, orgId: token.orgId });
    if (!item) {
      return NextResponse.json(
        { message: "Item not found" },
        { status: 404 }
      );
    }

    await SystemList.deleteOne({ _id: id, orgId: token.orgId });

    return NextResponse.json(
      { message: "System List deleted successfully!" },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}

export async function PUT(req) {
  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    await connectDB();

    const body = await req.json();
    const { id, listItem } = body;
    const orgId = token.orgId;

    if (!id) {
      return NextResponse.json(
        { message: "ID is required" },
        { status: 400 }
      );
    }

    if (!listItem || !listItem.trim()) {
      return NextResponse.json(
        { message: "List item is required" },
        { status: 400 }
      );
    }

    const item = await SystemList.findOne({ _id: id, orgId });
    if (!item) {
      return NextResponse.json(
        { message: "Item not found" },
        { status: 404 }
      );
    }

    const newValue = listItem.trim();
    const oldValue = item.listItem;
    const updated = await SystemList.findOneAndUpdate(
      { _id: id, orgId },
      { listItem: newValue },
      { returnDocument: "after" }
    );

    if (oldValue !== newValue) {
      await propagateMasterValueRename(item, newValue, orgId);

      if (item.listName.trim().toLowerCase() === "vertical") {
        await SystemList.updateMany(
          { orgId, listName: oldValue },
          { $set: { listName: newValue } },
        );
      }
    }

    return NextResponse.json(
      { message: "System List updated successfully!", data: updated },
      { status: 200 }
    );
  } catch (err) {
    if (err.code === 11000) {
      return NextResponse.json(
        { message: "System List already exists!" },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
