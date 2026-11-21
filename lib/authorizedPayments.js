// FILE PATH: lib/authorizedPayments.js   (REPLACE whole file)
// Copy everything below this line into the file at the path above.

import FundRequest from "@/models/FundRequest";
import PaymentInfo from "@/models/PaymentInfo";
import { mirrorFundRequestNotesToPayment } from "@/lib/fundRequestPaymentNotes";

const NA = "NA";

/**
 * Builds the PaymentInfo payload for an authorized fund request.
 * Several PaymentInfo fields are required (description, paymentType, frType,
 * subVertical, paymentTo, requestedBy, status, amounts) while the matching
 * FundRequest fields can be empty on older / imported records. Every required
 * field gets a fallback so an authorized fund request can never fail to
 * produce its payment record.
 */
export function buildPaymentFromFundRequest(fr) {
  const amount = Number(fr.amount) || 0;
  return {
    paymentType: fr.paymentType || NA,
    frType: fr.frType || NA,
    woNo: fr.woNo,
    woTitle: fr.woTitle,
    tenderNo: fr.tenderNo,
    tenderDesc: fr.tenderDesc,
    description: fr.description || fr.woTitle || fr.tenderDesc || `Fund Request ${fr.frNo}`,
    requestAmount: amount,
    paidAmount: 0,
    balanceAmount: amount,
    vertical: fr.vertical,
    subVertical: fr.subVertical || fr.vertical || NA,
    paymentTo: fr.paymentTo || NA,
    requestedBy: fr.requestedBy || fr.authorizedBy || NA,
    requestedById: fr.requestedById,
    isApproved: fr.isApproved,
    approvedBy: fr.approvedBy,
    approvedDate: fr.approvalDate,
    isAuthorized: fr.isAuthorized,
    authorizedBy: fr.authorizedBy,
    authorizationDate: fr.authorizationDate,
    status: fr.status && fr.status !== "Rejected" ? fr.status : "Pending Payment",
    requestedDate: fr.requestedDate,
    paymentPriority: fr.paymentPriority,
    dueDate: fr.dueDate,
    invoiceNo: fr.invoiceNo,
    invoiceDate: fr.invoiceDate,
    paidDate: null,
    requestNo: fr.frNo,
    state: fr.state,
    orgId: fr.orgId,
  };
}

/** Creates the payment for an authorized FR if it does not exist yet. */
export async function ensurePaymentForFundRequest(fr) {
  const existing = await PaymentInfo.findOne({ requestNo: fr.frNo, orgId: fr.orgId }).select("_id").lean();
  if (existing) {
    await mirrorFundRequestNotesToPayment(fr, existing);
    return null;
  }
  const payment = await PaymentInfo.create(buildPaymentFromFundRequest(fr));
  await mirrorFundRequestNotesToPayment(fr, payment);
  return payment;
}

/**
 * Self-heal: every authorized fund request of the org must have a payment.
 * Creates any missing ones (e.g. earlier failed creations). Never throws.
 * Returns { created: [frNo], failed: [{ frNo, error }] }.
 */
export async function syncAuthorizedPayments(orgId, onlyFrNo) {
  const result = { created: [], failed: [] };
  try {
    const filter = { orgId, isAuthorized: true };
    if (onlyFrNo) filter.frNo = onlyFrNo;
    const authorized = await FundRequest.find(filter).lean();
    if (!authorized.length) return result;

    const existing = await PaymentInfo.find({
      orgId,
      requestNo: { $in: authorized.map((f) => f.frNo) },
    }).select("_id requestNo").lean();
    const paymentByFrNo = new Map(existing.map((p) => [p.requestNo, p]));
    const have = new Set(existing.map((p) => p.requestNo));

    for (const fr of authorized) {
      const payment = paymentByFrNo.get(fr.frNo);
      if (payment) {
        try {
          await mirrorFundRequestNotesToPayment(fr, payment);
        } catch (err) {
          console.error(`Fund request note mirror failed for ${fr.frNo}:`, err?.message);
        }
      }
    }

    for (const fr of authorized) {
      if (have.has(fr.frNo)) continue;
      try {
        const payment = await PaymentInfo.create(buildPaymentFromFundRequest(fr));
        await mirrorFundRequestNotesToPayment(fr, payment);
        result.created.push(fr.frNo);
      } catch (err) {
        console.error(`Payment sync failed for ${fr.frNo}:`, err?.message);
        result.failed.push({ frNo: fr.frNo, error: err?.message || String(err) });
      }
    }
  } catch (err) {
    console.error("Authorized payment sync error:", err);
    result.failed.push({ frNo: onlyFrNo || "*", error: err?.message || String(err) });
  }
  return result;
}

/** Explains why a given fund request does / does not appear in payments. */
export async function diagnoseFundRequestPayment(orgId, frNo) {
  const fr = await FundRequest.findOne({ orgId, frNo }).lean();
  if (!fr) {
    return {
      frNo,
      found: false,
      hint: "No fund request with this number exists in your organization.",
    };
  }

  const payments = await PaymentInfo.find({ requestNo: frNo, orgId }).select("_id status requestedById requestAmount").lean();
  const validationError = new PaymentInfo(buildPaymentFromFundRequest(fr)).validateSync();

  return {
    frNo,
    found: true,
    fundRequest: {
      status: fr.status,
      isApproved: fr.isApproved,
      isAuthorized: fr.isAuthorized,
      orgId: fr.orgId,
      requestedById: fr.requestedById || null,
      missingRequiredFields: ["paymentType", "frType", "subVertical", "paymentTo", "requestedBy", "description"].filter((k) => !fr[k]),
    },
    paymentsFound: payments.map((p) => ({
      id: p._id.toString(),
      status: p.status,
      requestedById: p.requestedById || null,
    })),
    paymentWouldPassValidation: !validationError,
    validationErrors: validationError ? Object.values(validationError.errors).map((e) => e.message) : [],
    reason: !fr.isAuthorized
      ? "Fund request is NOT marked isAuthorized, so no payment is created for it."
      : payments.length
        ? "Payment record exists. If it is not visible, the logged-in user is not ADMIN/SYS_ADMIN and requestedById does not match their employee id."
        : "Authorized but payment missing; calling the sync endpoint will create it.",
  };
}