import Note from "@/models/Note";
import PaymentInfo from "@/models/PaymentInfo";

export async function mirrorFundRequestNotesToPayment(fr, paymentOrNull = null) {
  if (!fr?.isAuthorized) return 0;

  let payment = paymentOrNull;
  if (!payment) {
    payment = await PaymentInfo.findOne({
      orgId: fr.orgId,
      requestNo: fr.frNo,
    }).select("_id").lean();
  }
  if (!payment) return 0;

  const fundRequestEntityIds = [fr._id?.toString(), fr.frNo].filter(Boolean);
  const sourceNotes = await Note.find({
    orgId: fr.orgId,
    entityType: "FundRequest",
    entityId: { $in: fundRequestEntityIds },
  }).lean();
  if (!sourceNotes.length) return 0;

  const paymentEntityId = payment._id.toString();
  const existingCopies = await Note.find({
    orgId: fr.orgId,
    entityType: "PAYMENT",
    entityId: paymentEntityId,
  }).select("date notes loggedBy username").lean();

  const copiedKeys = new Set(
    existingCopies.map((note) =>
      [
        note.notes,
        note.loggedBy || "",
        note.username || "",
        note.date ? new Date(note.date).toISOString() : "",
      ].join("\u0000"),
    ),
  );

  const copies = [];
  for (const source of sourceNotes) {
    const date = source.date ? new Date(source.date) : new Date(source.createdAt);
    if (Number.isNaN(date.getTime())) continue;
    const key = [
      source.notes,
      source.loggedBy || "",
      source.username || "",
      date.toISOString(),
    ].join("\u0000");

    if (copiedKeys.has(key)) continue;
    copiedKeys.add(key);
    copies.push({
      date,
      notes: source.notes,
      loggedBy: source.loggedBy,
      username: source.username,
      entityType: "PAYMENT",
      entityId: paymentEntityId,
      orgId: fr.orgId,
    });
  }

  if (copies.length) await Note.create(copies);
  return copies.length;
}
