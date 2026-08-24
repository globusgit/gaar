import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import Notification from "@/models/Notification";
import { requireAuth } from "@/lib/apiGuard";

export async function GET(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit")) || 50;

    const query = {
      $or: [
        { userId: token.id, orgId: token.orgId },
        { orgId: token.orgId, userId: { $exists: false } },
      ],
      // Never return notifications this user has cleared for themselves.
      clearedBy: { $ne: token.id },
    };

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(limit);

    // Compute a per-user "read" flag from readBy, and don't leak other
    // users' readBy/clearedBy lists to the client.
    const data = notifications.map((n) => ({
      _id: n._id,
      title: n.title,
      message: n.message,
      type: n.type,
      createdAt: n.createdAt,
      read: n.readBy.includes(token.id),
    }));

    return NextResponse.json({ data }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const body = await req.json();
    const notification = await Notification.create({
      title: body.title,
      message: body.message,
      type: body.type || "info",
      userId: token.id,
      orgId: token.orgId,
      createdAt: new Date(),
    });

    return NextResponse.json(
      { message: "Notification created!", data: notification },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}

export async function PATCH(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  try {
    const body = await req.json();
    const { notificationId, notificationIds } = body;

    const ids =
      Array.isArray(notificationIds) && notificationIds.length > 0
        ? notificationIds
        : notificationId
          ? [notificationId]
          : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "notificationId or notificationIds is required" },
        { status: 400 }
      );
    }

    // A user may mark as read: their own personal notifications, or any
    // org-wide notification for their org. Marking as read only ever adds
    // this user's id to readBy — it never affects any other user's view
    // of the same (possibly shared) notification.
    const result = await Notification.updateMany(
      {
        _id: { $in: ids },
        $or: [
          { userId: token.id, orgId: token.orgId },
          { orgId: token.orgId, userId: { $exists: false } },
        ],
      },
      { $addToSet: { readBy: token.id } }
    );

    return NextResponse.json(
      { data: { matched: result.matchedCount }, updated: true },
      { status: 200 }
    );
  } catch (err) {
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
    const notificationId = searchParams.get("notificationId");
    const clearAll = searchParams.get("all") === "true";

    const ownership = {
      $or: [
        { userId: token.id, orgId: token.orgId },
        { orgId: token.orgId, userId: { $exists: false } },
      ],
    };

    // "Clear" never deletes the underlying notification (it may be shared
    // by other users in the org) — it only records that this user cleared
    // it, so it's excluded from their own future GETs.
    if (clearAll) {
      const result = await Notification.updateMany(ownership, {
        $addToSet: { clearedBy: token.id },
      });

      return NextResponse.json(
        { message: "Notifications cleared", data: { matched: result.matchedCount } },
        { status: 200 }
      );
    }

    if (!notificationId) {
      return NextResponse.json(
        { message: "notificationId is required" },
        { status: 400 }
      );
    }

    const result = await Notification.updateOne(
      { _id: notificationId, ...ownership },
      { $addToSet: { clearedBy: token.id } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: "Notification not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { message: "Notification cleared" },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { message: "Something went wrong!" },
      { status: 500 }
    );
  }
}
