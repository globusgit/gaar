import { connectDB } from "@/lib/mongoose";
import FundRequest from "@/models/FundRequest";
import Employee from "@/models/Employee";
import * as XLSX from "xlsx";
import { requireAuth, buildSearchOr, sanitizeSortField } from "@/lib/apiGuard";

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
  await connectDB();

  const token = await requireAuth(req);
  if (token instanceof Response) return token;

  const { searchParams } = new URL(req.url);

  const search = searchParams.get("search") || "";
  const sortField = sanitizeSortField(searchParams.get("sortField") || "createdAt");
  const sortOrder = searchParams.get("sortOrder") === "asc" ? 1 : -1;
  const scope = searchParams.get("scope") || "all";

  let filter = { orgId: token.orgId };

  const isAdmin = token.role === "ADMIN" || token.role === "SYS_ADMIN";

  if (!isAdmin || scope === "mine") {
    const employee = await Employee.findOne({
      $or: [
        { empId: token.username },
        { phone: token.username },
      ],
      orgId: token.orgId,
    }).lean();

    if (employee) {
      filter.requestedById = employee._id;
    } else {
      filter.requestedById = null;
    }
  }

  if (search) {
    filter.$or = buildSearchOr(search, FR_SEARCH_FIELDS);
  }

  const fundRequests = await FundRequest.find(filter)
    .sort({ [sortField]: sortOrder })
    .lean();
  const data = fundRequests.map((fr) => ({
    "FR No": fr.frNo || "",
    "Invoice No.": fr.invoiceNo || "",
    "Invoice Date": fr.invoiceDate
      ? new Date(fr.invoiceDate).toLocaleDateString("en-IN")
      : "",
    Department: fr.paymentTo || "",
    "Req. Date": fr.requestedDate
      ? new Date(fr.requestedDate).toLocaleDateString("en-IN")
      : "",
    Description: fr.description || "",
    Amount: fr.amount || 0,
    Status: fr.status || "",
    "Requested By": fr.requestedBy || "",
    Approved: fr.isApproved ? "Yes" : "No",
    Authorized: fr.isAuthorized ? "Yes" : "No",
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "FR");

  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  return new Response(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": "attachment; filename=FundRequests.xlsx",
    },
  });
}
