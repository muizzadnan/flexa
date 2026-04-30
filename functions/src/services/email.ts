/**
 * Email Service — Dispute Dispatch
 *
 * Sends dispute emails and follow-ups to carriers.
 * Uses nodemailer for SMTP delivery.
 */
import * as nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
});

// Carrier billing email directory (expandable)
const CARRIER_EMAILS: Record<string, string> = {
  "Maersk": "disputes@example-maersk.com",
  "MSC": "disputes@example-msc.com",
  "CMA CGM": "disputes@example-cmacgm.com",
  "Hapag-Lloyd": "disputes@example-hapag.com",
  "ONE": "disputes@example-one.com",
  "Evergreen": "disputes@example-evergreen.com",
  "COSCO": "disputes@example-cosco.com",
  "ZIM": "disputes@example-zim.com",
  "Yang Ming": "disputes@example-yangming.com",
};

export async function sendDisputeEmail(dispute: any): Promise<void> {
  const carrierEmail = CARRIER_EMAILS[dispute.carrier] || "";

  if (!carrierEmail) {
    console.warn(`No billing email configured for carrier: ${dispute.carrier}`);
    return;
  }

  const isFollowUp = dispute.isFollowUp || false;

  const subject = isFollowUp
    ? `Follow-up: Dispute ${dispute.disputeRef} — Invoice ${dispute.invoiceNumber} — Container ${dispute.containerNumber}`
    : `Dispute — Invoice ${dispute.invoiceNumber} — Container ${dispute.containerNumber}`;

  const body = isFollowUp
    ? `Dear ${dispute.carrier} Billing Team,

This is a follow-up regarding dispute ${dispute.disputeRef} submitted on our original correspondence date.

We have not yet received a response to our dispute of the ${dispute.disputeType?.replace(/_/g, " ")} charge on invoice ${dispute.invoiceNumber} for container ${dispute.containerNumber}.

Amount disputed: ${dispute.currency} ${dispute.amountChallenged}

We kindly request a status update or a revised invoice / credit note.

Kind regards,
Freight Advocate (Automated Follow-up — Ref: ${dispute.disputeRef})`
    : dispute.draftMessage || `Dear ${dispute.carrier} Billing Team,

We dispute the charge on invoice ${dispute.invoiceNumber}.

${dispute.reasoning}

Kind regards,
Freight Advocate (Automated Dispute — Ref: ${dispute.disputeRef})`;

  const mailOptions = {
    from: process.env.SMTP_USER || "disputes@freightadvocate.com",
    to: carrierEmail,
    subject,
    text: body,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Dispute email sent: ${dispute.disputeRef} to ${dispute.carrier}`);
  } catch (error) {
    console.error(`Failed to send dispute email for ${dispute.disputeRef}:`, error);
    throw error;
  }
}
