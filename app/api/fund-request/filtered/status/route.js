import { NextResponse } from "next/server";
import connectDB from "@/lib/mongoose";
import FundRequest from "@/models/FundRequest";
import Employee from "@/models/Employee";
import { requireAuth } from "@/lib/apiGuard";
import { buildPersonPhotoMap, attachPersonPhotosToList, FUND_REQUEST_PERSON_FIELDS } from "@/lib/personPhoto";

export async function GET(req, res) {
  try {
    await connectDB();

    const token = await requireAuth(req);
    if (token instanceof Response) return token;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page")) || 1;
    const limit = parseInt(searchParams.get("limit")) || 20;
    const skip = (page - 1) * limit;
    const filter = { orgId: token.orgId };
    if (status) {
      filter.status = status;
    }

    if (!["ADMIN", "SYS_ADMIN", "MANAGER"].includes(token.role)) {
      const employee = await Employee.findOne({
        $or: [
          { empId: token.username },
          { phone: token.username },
        ],
        orgId: token.orgId,
      }).lean();

      if (!employee) {
        return NextResponse.json(
          {
            data: [],
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
          { status: 200 },
        );
      }
      filter.requestedById = employee._id;
    }

    const [fundRequests, total] = await Promise.all([
      FundRequest.find(filter).skip(skip).limit(limit),
      FundRequest.countDocuments(filter),
    ]);

    const photoMap = await buildPersonPhotoMap(token.orgId);
    const data = attachPersonPhotosToList(fundRequests, photoMap, FUND_REQUEST_PERSON_FIELDS);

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
