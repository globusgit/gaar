import { connectDB } from "@/lib/mongoose";
import PaymentInfo from "@/models/PaymentInfo";
import Employee from "@/models/Employee";
import * as XLSX from "xlsx";
import { requireAuth, buildSearchOr } from "@/lib/apiGuard";

const PAYMENT_SEARCH_FIELDS = {
  stringFields: [
    "paymentType","frType","woNo","woTitle","tenderNo","tenderDesc","description",
    "vertical","subVertical","paymentTo","requestedBy","approvedBy","authorizedBy",
    "status","paymentPriority","requestNo","state",
  ],
  numberFields: ["requestAmount","paidAmount","balanceAmount"],
  dateFields: ["requestedDate","approvedDate","authorizationDate","dueDate","paidDate"],
};

export async function GET(req) {
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || "";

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

  const data = await PaymentInfo.find(query).lean();

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, "Payments");

  const buffer = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  });

  return new Response(buffer, {
    headers: {
      "Content-Disposition": "attachment; filename=payments.xlsx",
    },
  });
}
