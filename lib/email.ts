import nodemailer from "nodemailer";
import Config from "@/models/Config";
import Employee from "@/models/Employee";
import FundRequest from "@/models/FundRequest";
import type { Types } from "mongoose";
 
type FundRequestEmail = {
  _id: Types.ObjectId | string;
  frNo: string;
  amount: number;
  requestedBy: string;
  requestedById?: string;
  paymentPriority?: string;
  description?: string;
  orgId: string;
};
 
type MailSettings = {
  emailEnabled?: string;
  smtpHost?: string;
  smtpPort?: string;
  smtpUser?: string;
  smtpPassword?: string;
  smtpSecure?: string;
  emailFrom?: string;
};
 
const EMAIL_SETTING_NAMES = [
  "emailEnabled", "smtpHost", "smtpPort", "smtpUser", "smtpPassword",
  "smtpSecure", "emailFrom",
];
 
function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
 
function uniqueEmails(values: Array<string | null | undefined>) {
  return [...new Set(values.map((value) => value?.trim().toLowerCase()).filter(Boolean))] as string[];
}
 
async function getMailSettings(orgId: string): Promise<MailSettings | null> {
  const configs = await Config.find({ orgId, name: { $in: EMAIL_SETTING_NAMES } }).lean();
  const settings = Object.fromEntries(configs.map((config) => [config.name, config.value])) as MailSettings;
  if (settings.emailEnabled !== "true" || !settings.smtpHost || !settings.smtpPort || !settings.emailFrom) {
    return null;
  }
  return settings;
}
 
async function send(orgId: string, recipients: string[], subject: string, html: string) {
  const to = uniqueEmails(recipients);
  if (to.length === 0) return { sent: false, reason: "no-recipients" };
 
  const settings = await getMailSettings(orgId);
  if (!settings) return { sent: false, reason: "email-disabled-or-incomplete" };
 
  const port = Number(settings.smtpPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error("Email notification skipped: invalid SMTP port");
    return { sent: false, reason: "invalid-smtp-port" };
  }
 
  const transporter = nodemailer.createTransport({
    host: settings.smtpHost,
    port,
    secure: settings.smtpSecure === "true",
    auth: settings.smtpUser
      ? { user: settings.smtpUser, pass: settings.smtpPassword || "" }
      : undefined,
  });
 
  try {
    await transporter.sendMail({ from: settings.emailFrom, to, subject, html });
    return { sent: true };
  } catch (error) {
    console.error("Email notification delivery failed:", error);
    return { sent: false, reason: "delivery-failed" };
  }
}
 
function requestDetails(fr: FundRequestEmail, appUrl: string) {
  const url = `${appUrl.replace(/\/$/, "")}/fund-request/${encodeURIComponent(String(fr._id))}`;
  return `<p><strong>Request:</strong> ${escapeHtml(fr.frNo)}</p>
    <p><strong>Requester:</strong> ${escapeHtml(fr.requestedBy)}</p>
    <p><strong>Amount:</strong> ₹${Number(fr.amount || 0).toLocaleString("en-IN")}</p>
    <p><strong>Priority:</strong> ${escapeHtml(fr.paymentPriority || "Not specified")}</p>
    <p><strong>Description:</strong> ${escapeHtml(fr.description || "Not provided")}</p>
    <p><a href="${escapeHtml(url)}">Open this fund request in GAAR</a></p>`;
}
 
export async function emailApproversForNewFundRequest(fr: FundRequestEmail, appUrl: string) {
  try {
    const approvers = await Employee.find({
      orgId: fr.orgId,
      designation: { $regex: /^director$/i },
      status: "Active",
      email: { $exists: true, $nin: [null, ""] },
    }).select("email").lean();
 
    return await send(
      fr.orgId,
      approvers.map((employee) => employee.email),
      `[GAAR] ${fr.frNo} requires approval`,
      `<p>A new fund request was submitted for approval.</p>${requestDetails(fr, appUrl)}`,
    );
  } catch (error) {
    console.error("New fund request email notification failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}
 
export async function emailRequesterForFundRequestStatus(
  fr: FundRequestEmail,
  status: "Approved" | "Authorized" | "Rejected" | "Unapproved",
  appUrl: string,
) {
  try {
    if (!fr.requestedById) return { sent: false, reason: "requester-not-linked" };
    const requester = await Employee.findOne({ _id: fr.requestedById, orgId: fr.orgId })
      .select("email")
      .lean();
 
    return await send(
      fr.orgId,
      requester?.email ? [requester.email] : [],
      `[GAAR] ${fr.frNo} ${status.toLowerCase()}`,
      `<p>Your fund request has been <strong>${escapeHtml(status.toLowerCase())}</strong>.</p>${requestDetails(fr, appUrl)}`,
    );
  } catch (error) {
    console.error("Fund request status email notification failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}
 
type PaymentEmail = {
  _id: Types.ObjectId | string;
  requestNo?: string;
  paymentTo?: string;
  paymentType?: string;
  description?: string;
  requestAmount?: number;
  paidAmount?: number;
  balanceAmount?: number;
  requestedById?: string;
  orgId: string;
};

type PaymentTransactionEmail = {
  amount: number;
  txnDate?: Date | string | null;
  txnType?: string | null;
  txnNote?: string | null;
};

function inr(value: unknown) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function paymentDetailsHtml(
  payment: PaymentEmail,
  txn: PaymentTransactionEmail,
  appUrl: string,
  chequeCleared: boolean,
) {
  const url = `${appUrl.replace(/\/$/, "")}/payments/edit/${encodeURIComponent(String(payment._id))}`;
  const txnDate = txn.txnDate ? new Date(txn.txnDate) : null;
  return `<p><strong>Fund Request:</strong> ${escapeHtml(payment.requestNo || "Not specified")}</p>
    <p><strong>Payment To:</strong> ${escapeHtml(payment.paymentTo || "Not specified")}</p>
    <p><strong>Description:</strong> ${escapeHtml(payment.description || "Not provided")}</p>
    <p><strong>Requested Amount:</strong> ${inr(payment.requestAmount)}</p>
    <p><strong>${chequeCleared ? "Cheque Cleared Amount" : "Amount Paid Now"}:</strong> ${inr(txn.amount)}</p>
    <p><strong>Total Paid So Far:</strong> ${inr(payment.paidAmount)}</p>
    <p><strong>Balance Remaining:</strong> ${inr(Math.max(Number(payment.balanceAmount || 0), 0))}</p>
    ${txn.txnType ? `<p><strong>Payment Mode:</strong> ${escapeHtml(txn.txnType)}</p>` : ""}
    ${txnDate && !Number.isNaN(txnDate.getTime()) ? `<p><strong>Transaction Date:</strong> ${escapeHtml(txnDate.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }))}</p>` : ""}
    ${txn.txnNote ? `<p><strong>Note:</strong> ${escapeHtml(txn.txnNote)}</p>` : ""}
    <p><a href="${escapeHtml(url)}">Open this payment in GAAR</a></p>`;
}

// Tells the person who requested a payment that money has actually been paid
// against it. Sent as "fully paid" when nothing is left to pay, otherwise as
// "partially paid". `payment` must be the payment document AFTER the paid
// amount was applied, so the paid / balance figures in the mail are current.
export async function emailRequesterForPaymentReceived(
  payment: PaymentEmail,
  txn: PaymentTransactionEmail,
  isFullyPaid: boolean,
  appUrl: string,
  options: { chequeCleared?: boolean } = {},
) {
  try {
    let requesterId = payment.requestedById;
    if (!requesterId && payment.requestNo) {
      const fr = await FundRequest.findOne({ frNo: payment.requestNo, orgId: payment.orgId })
        .select("requestedById")
        .lean();
      requesterId = fr?.requestedById;
    }
    if (!requesterId) return { sent: false, reason: "requester-not-linked" };

    const requester = await Employee.findOne({ _id: requesterId, orgId: payment.orgId })
      .select("email")
      .lean();

    const chequeCleared = !!options.chequeCleared;
    const ref = payment.requestNo || String(payment._id);
    const label = isFullyPaid ? "fully paid" : "partially paid";
    const intro = isFullyPaid
      ? `Your payment request has been <strong>fully paid</strong>${chequeCleared ? " (cheque cleared)" : ""}.`
      : `Your payment request has been <strong>partially paid</strong>${chequeCleared ? " (cheque cleared)" : ""}. The remaining balance is still pending.`;

    return await send(
      payment.orgId,
      requester?.email ? [requester.email] : [],
      `[GAAR] Payment ${label}: ${ref}`,
      `<p>${intro}</p>${paymentDetailsHtml(payment, txn, appUrl, chequeCleared)}`,
    );
  } catch (error) {
    console.error("Payment received email notification failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}

export async function emailDirectorsReport(orgId: string, subject: string, html: string) {
  try {
    const directors = await Employee.find({
      orgId,
      designation: { $regex: /director/i },
      status: "Active",
      email: { $exists: true, $nin: [null, ""] },
    }).select("email").lean();
    return await send(
      orgId,
      directors.map((d) => d.email),
      subject,
      html,
    );
  } catch (error) {
    console.error("Director report email failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}
export async function sendSmtpTestEmail(orgId: string, recipient: string, appUrl: string) {
  try {
    return await send(
      orgId,
      [recipient],
      "[GAAR] Email configuration test",
      `<p>Your GAAR email notification configuration is working correctly.</p>
       <p><strong>Environment:</strong> ${escapeHtml(appUrl)}</p>
       <p>No fund request was created by this test.</p>`,
    );
  } catch (error) {
    console.error("SMTP test email failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}
 
function taskLink(appUrl: string, taskId: string) {
  return `${appUrl.replace(/\/$/, "")}/tasks/${encodeURIComponent(taskId)}`;
}
 
function taskDetailsHtml(task: { taskId: string; description: string; status: string; assignedAt?: string | null; endDate?: string | null; endTime?: string | null; taskSource?: string | null; taskType?: string | null; subTaskType?: string | null }, appUrl: string, extraMessage?: string, assignedAtFormatOptions?: Intl.DateTimeFormatOptions) {
  return `<p>${extraMessage ? escapeHtml(extraMessage) + "<br/><br/>" : ""}</p>
    <p><strong>Task ID:</strong> ${escapeHtml(task.taskId)}</p>
    <p><strong>Description:</strong> ${escapeHtml(task.description)}</p>
    <p><strong>Status:</strong> ${escapeHtml(task.status)}</p>
    ${task.taskSource ? `<p><strong>Task Source:</strong> ${escapeHtml(task.taskSource)}</p>` : ""}
    ${task.taskType ? `<p><strong>Task Type:</strong> ${escapeHtml(task.taskType)}${task.subTaskType ? ` / ${escapeHtml(task.subTaskType)}` : ""}</p>` : ""}
    ${task.assignedAt ? `<p><strong>Assigned Date:</strong> ${escapeHtml(new Date(task.assignedAt).toLocaleString("en-IN", assignedAtFormatOptions))}</p>` : ""}
    ${task.endDate ? `<p><strong>End Date:</strong> ${escapeHtml(new Date(task.endDate).toLocaleDateString("en-IN"))}</p>` : ""}
    ${task.endTime ? `<p><strong>End Time:</strong> ${escapeHtml(task.endTime)}</p>` : ""}
    <p><a href="${escapeHtml(taskLink(appUrl, task.taskId))}">Open this task in GAAR</a></p>`;
}
 
// Shows an employee as "EMP-ID (Employee Name)". Falls back to just the ID when
// no matching employee (or no name) is found, so the email is never blocked.
async function empIdWithName(orgId: string, empId: string) {
  try {
    const employee = await Employee.findOne({ orgId, empId }).select("name").lean();
    return employee?.name ? `${empId} (${employee.name})` : empId;
  } catch {
    return empId;
  }
}
 
export async function emailTaskAssigned({
  orgId,
  task,
  assignedBy,
  appUrl,
}: {
  orgId: string;
  task: { taskId: string; description: string; status: string; assignedAt?: string | null; endDate?: string | null; endTime?: string | null; taskSource?: string | null; taskType?: string | null; subTaskType?: string | null; assignedToEmpIds?: string[] };
  assignedBy: string;
  appUrl: string;
}) {
  try {
    const employees = await Employee.find({
      orgId,
      empId: { $in: task.assignedToEmpIds || [] },
      email: { $exists: true, $nin: [null, ""] },
    }).select("email empId").lean();
 
    if (employees.length === 0) return { sent: false, reason: "no-recipients" };
 
    const assignedByLabel = await empIdWithName(orgId, assignedBy);
    const normalize = (value?: string | null) => String(value ?? "").trim().toLowerCase();
 
    // A task is a SELF TASK for the assignee who is also the person assigning it.
    const selfRecipients = employees
      .filter((employee) => normalize(employee.empId) === normalize(assignedBy))
      .map((employee) => employee.email);
    const otherRecipients = employees
      .filter((employee) => normalize(employee.empId) !== normalize(assignedBy))
      .map((employee) => employee.email);
 
    let result: { sent: boolean; reason?: string } = { sent: false, reason: "no-recipients" };
 
    if (otherRecipients.length > 0) {
      result = await send(
        orgId,
        otherRecipients,
        `[GAAR] Task assigned: ${task.taskId}`,
        `<p>A new task has been assigned to you by <strong>${escapeHtml(assignedByLabel)}</strong>.</p>${taskDetailsHtml(task, appUrl, undefined, { timeZone: "Asia/Kolkata" })}`,
      );
    }
 
    if (selfRecipients.length > 0) {
      const selfResult = await send(
        orgId,
        selfRecipients,
        `[GAAR] SELF TASK - Task assigned: ${task.taskId}`,
        `<p><strong>SELF TASK</strong></p><p>You have assigned this task to yourself (<strong>${escapeHtml(assignedByLabel)}</strong>).</p>${taskDetailsHtml(task, appUrl, undefined, { timeZone: "Asia/Kolkata" })}`,
      );
      // Keep a successful send if either email went out.
      if (!result.sent) result = selfResult;
    }
 
    return result;
  } catch (error) {
    console.error("Task assignment email notification failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}
 
export async function sendPasswordResetEmail(orgId: string, recipient: string, resetUrl: string) {
  try {
    return await send(
      orgId,
      [recipient],
      "[GAAR] Password reset",
      `<p>Reset your password using this link: <a href="${escapeHtml(resetUrl)}">${escapeHtml(resetUrl)}</a></p>
       <p>This link expires in 1 hour. If you did not request this, ignore this email.</p>`,
    );
  } catch (error) {
    console.error("Password reset email failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}
export async function emailTaskStatusUpdated({
  orgId,
  task,
  updatedBy,
  appUrl,
}: {
  orgId: string;
  task: { taskId: string; description: string; status: string; assignedAt?: string | null; endDate?: string | null; endTime?: string | null; taskSource?: string | null; taskType?: string | null; subTaskType?: string | null; createdByEmpId?: string | null };
  updatedBy: string;
  appUrl: string;
}) {
  try {
    const creator = await Employee.findOne({
      orgId,
      empId: task.createdByEmpId,
      email: { $exists: true, $nin: [null, ""] },
    }).select("email").lean();
 
    const recipients = creator?.email ? [creator.email] : [];
    if (recipients.length === 0) return { sent: false, reason: "no-recipients" };
 
    return await send(
      orgId,
      recipients,
      `[GAAR] Task updated: ${task.taskId}`,
      `<p>The task assigned by you has been updated by <strong>${escapeHtml(updatedBy)}</strong>.</p>${taskDetailsHtml(task, appUrl)}`,
    );
  } catch (error) {
    console.error("Task status update email notification failed:", error);
    return { sent: false, reason: "notification-failed" };
  }
}