/**
 * Freight Advocate — Cloud Functions Entry Point
 *
 * Core backend logic for:
 * 1. Invoice extraction pipeline (PDF → structured data)
 * 2. Shipment matching engine
 * 3. D&D dispute intelligence engine
 * 4. Dispute automation & dispatch
 * 5. Daily report generation
 * 6. Gmail / Outlook OAuth & inbox sync
 */
import * as admin from "firebase-admin";
import * as crypto from "crypto";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { extractInvoice } from "./extraction/extract";
import { matchShipment } from "./matching/match";
import { auditCharge } from "./dispute/audit";
import { buildDisputePack, shouldAutoSend } from "./dispute/dispute-engine";
import { sendDisputeEmail } from "./services/email";
import {
  getGmailAuthUrl,
  handleGmailCallback,
  syncGmailInbox,
  type GmailTokens,
} from "./services/gmail";
import {
  getOutlookAuthUrl,
  handleOutlookCallback,
  syncOutlookInbox,
  type OutlookTokens,
} from "./services/outlook";
import { classifyEmail, applyCarrierReply } from "./services/emailProcessor";

admin.initializeApp();
const db = admin.firestore();

// ─── 1. Invoice Upload Trigger ─────────────────────────────────
// When a new invoice document is created, kick off extraction
export const onInvoiceUploaded = onDocumentCreated(
  "invoices/{invoiceId}",
  async (event) => {
    const snap = event.data;
    if (!snap) return;

    const invoiceId = event.params.invoiceId;
    const data = snap.data();

    try {
      // Update status to extracting
      await snap.ref.update({ status: "extracting" });

      // Stage 1: Extract structured data from the PDF
      const extraction = await extractInvoice(data.rawDocumentUrl);

      // Update with extracted data
      await snap.ref.update({
        ...extraction,
        status: "extracted",
        extractedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`Invoice ${invoiceId} extracted successfully`);
    } catch (error) {
      console.error(`Extraction failed for ${invoiceId}:`, error);
      await snap.ref.update({ status: "error", errorMessage: String(error) });
    }
  }
);

// ─── 2. Matching Trigger ────────────────────────────────────────
// After extraction, match invoice lines to shipments
export const onInvoiceExtracted = onDocumentUpdated(
  "invoices/{invoiceId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    // Only trigger when status changes to "extracted"
    if (before.status === "extracted" || after.status !== "extracted") return;

    const invoiceId = event.params.invoiceId;

    try {
      await event.data!.after.ref.update({ status: "matching" });

      // Match each line item to a shipment
      const lineItems = after.lineItems || [];
      const matchedItems = [];

      for (const item of lineItems) {
        const match = await matchShipment(item, db);
        matchedItems.push({ ...item, ...match });
      }

      await event.data!.after.ref.update({
        lineItems: matchedItems,
        status: "matched",
        matchedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`Invoice ${invoiceId}: ${matchedItems.length} lines matched`);
    } catch (error) {
      console.error(`Matching failed for ${invoiceId}:`, error);
      await event.data!.after.ref.update({ status: "error", errorMessage: String(error) });
    }
  }
);

// ─── 3. Audit Trigger ──────────────────────────────────────────
// After matching, run the 5-question audit on each charge
export const onInvoiceMatched = onDocumentUpdated(
  "invoices/{invoiceId}",
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    if (before.status === "matched" || after.status !== "matched") return;

    const invoiceId = event.params.invoiceId;

    try {
      await event.data!.after.ref.update({ status: "auditing" });

      const lineItems = after.lineItems || [];
      const auditedItems = [];

      for (const item of lineItems) {
        const auditResult = await auditCharge(item, db);
        auditedItems.push({ ...item, auditResult });
      }

      await event.data!.after.ref.update({
        lineItems: auditedItems,
        status: "audited",
        auditedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Create disputes for items that need it
      for (const item of auditedItems) {
        if (item.auditResult?.verdict === "dispute") {
          const disputePack = await buildDisputePack(item, after, db);

          // Check if auto-send is allowed
          const policySnap = await db.collection("policies").doc(after.orgId || "default").get();
          const policy = policySnap.data();

          const autoSend = policy ? shouldAutoSend(disputePack, policy) : false;

          await db.collection("disputes").add({
            ...disputePack,
            status: autoSend ? "sent" : "pending_approval",
            autonomyLevel: autoSend ? "send_within_policy" : "draft_only",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }

      console.log(`Invoice ${invoiceId}: audit complete`);
    } catch (error) {
      console.error(`Audit failed for ${invoiceId}:`, error);
      await event.data!.after.ref.update({ status: "error", errorMessage: String(error) });
    }
  }
);

// ─── 4. Approve Dispute (callable) ─────────────────────────────
export const approveDispute = onCall(async (request) => {
  const { disputeId } = request.data;
  if (!disputeId) throw new HttpsError("invalid-argument", "disputeId required");

  const disputeRef = db.collection("disputes").doc(disputeId);
  const disputeSnap = await disputeRef.get();

  if (!disputeSnap.exists) throw new HttpsError("not-found", "Dispute not found");

  const dispute = disputeSnap.data()!;

  if (dispute.status !== "pending_approval") {
    throw new HttpsError("failed-precondition", "Dispute is not pending approval");
  }

  // Send the dispute
  if (dispute.draftMessage) {
    await sendDisputeEmail(dispute);
  }

  await disputeRef.update({
    status: "sent",
    autonomyLevel: "send_within_policy",
    sentAt: admin.firestore.FieldValue.serverTimestamp(),
    auditTrail: admin.firestore.FieldValue.arrayUnion({
      timestamp: new Date().toISOString(),
      action: "Dispute approved and sent",
      detail: "Human approved the dispute. Email sent to carrier.",
      actor: "human",
    }),
  });

  return { success: true };
});

// ─── 5. "Fight This Fee" (callable) ────────────────────────────
export const fightThisFee = onCall(async (request) => {
  const { invoiceId, lineItemId } = request.data;
  if (!invoiceId || !lineItemId) {
    throw new HttpsError("invalid-argument", "invoiceId and lineItemId required");
  }

  const invoiceSnap = await db.collection("invoices").doc(invoiceId).get();
  if (!invoiceSnap.exists) throw new HttpsError("not-found", "Invoice not found");

  const invoice = invoiceSnap.data()!;
  const lineItem = invoice.lineItems?.find((li: any) => li.id === lineItemId);
  if (!lineItem) throw new HttpsError("not-found", "Line item not found");

  // Build dispute pack
  const disputePack = await buildDisputePack(lineItem, invoice, db);

  // Create dispute in drafted status (user initiated = always draft first)
  const disputeRef = await db.collection("disputes").add({
    ...disputePack,
    status: "drafted",
    autonomyLevel: "draft_only",
    triggeredBy: "fight_this_fee",
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return {
    success: true,
    disputeId: disputeRef.id,
    disputeRef: disputePack.disputeRef,
    reasoning: disputePack.reasoning,
    confidenceScore: disputePack.confidenceScore,
    amountChallenged: disputePack.amountChallenged,
    draftMessage: disputePack.draftMessage,
  };
});

// ─── 6. Daily Report Generator ─────────────────────────────────
export const generateDailyReport = onSchedule(
  { schedule: "every day 07:00", timeZone: "Europe/London" },
  async () => {
    const today = new Date().toISOString().split("T")[0];

    // Query today's processed invoices
    const invoicesSnap = await db.collection("invoices")
      .where("processedAt", ">=", new Date(`${today}T00:00:00Z`))
      .get();

    const disputesSnap = await db.collection("disputes")
      .where("createdAt", ">=", new Date(`${today}T00:00:00Z`))
      .get();

    let invoicesReviewed = 0;
    let autoCleared = 0;
    let chargesChallenged = 0;
    let overchargesTotal = 0;
    let duplicatesBlocked = 0;

    invoicesSnap.forEach((doc) => {
      const inv = doc.data();
      invoicesReviewed++;
      const items = inv.lineItems || [];
      for (const item of items) {
        if (item.auditResult?.verdict === "approve") autoCleared++;
        if (item.auditResult?.verdict === "dispute") {
          chargesChallenged++;
          overchargesTotal += item.auditResult?.overchargeAmount || 0;
        }
      }
    });

    let disputesSent = 0;
    let disputesDrafted = 0;

    disputesSnap.forEach((doc) => {
      const d = doc.data();
      if (d.status === "sent") disputesSent++;
      if (d.status === "pending_approval") disputesDrafted++;
    });

    await db.collection("dailyReports").add({
      date: today,
      invoicesReviewed,
      autoCleared,
      chargesChallenged,
      disputesSent,
      disputesDraftedForApproval: disputesDrafted,
      moneyProtected: {
        overchargesChallenged: overchargesTotal,
        duplicateFeesBlocked: duplicatesBlocked,
        currency: "GBP",
      },
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(`Daily report generated for ${today}`);
  }
);

// ─── 7. Dispute Follow-up Scheduler ────────────────────────────
export const disputeFollowUp = onSchedule(
  { schedule: "every day 09:00", timeZone: "Europe/London" },
  async () => {
    const today = new Date();

    const overdueDisputes = await db.collection("disputes")
      .where("status", "==", "sent")
      .where("followUpDate", "<=", today.toISOString().split("T")[0])
      .get();

    for (const doc of overdueDisputes.docs) {
      const dispute = doc.data();

      // Send follow-up email
      await sendDisputeEmail({
        ...dispute,
        isFollowUp: true,
      });

      // Update follow-up date to next interval
      const nextFollowUp = new Date(today);
      nextFollowUp.setDate(nextFollowUp.getDate() + 5);

      await doc.ref.update({
        followUpDate: nextFollowUp.toISOString().split("T")[0],
        auditTrail: admin.firestore.FieldValue.arrayUnion({
          timestamp: new Date().toISOString(),
          action: "Follow-up sent",
          detail: `No carrier response received. Follow-up email sent. Next follow-up: ${nextFollowUp.toISOString().split("T")[0]}`,
          actor: "agent",
        }),
      });
    }

    console.log(`Follow-up: ${overdueDisputes.size} disputes followed up`);
  }
);

// ─── Helper: generate & verify CSRF state tokens ───────────────
function generateStateToken(orgId: string): string {
  const secret = process.env.OAUTH_STATE_SECRET || "default-state-secret";
  const nonce = crypto.randomBytes(16).toString("hex");
  const hmac = crypto
    .createHmac("sha256", secret)
    .update(`${nonce}:${orgId}`)
    .digest("hex");
  return `${nonce}:${orgId}:${hmac}`;
}

function verifyStateToken(state: string): { valid: boolean; orgId: string } {
  const secret = process.env.OAUTH_STATE_SECRET || "default-state-secret";
  const parts = state.split(":");
  if (parts.length < 3) return { valid: false, orgId: "" };
  const hmac = parts.pop()!;
  const orgId = parts.pop()!;
  const nonce = parts.join(":");
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${nonce}:${orgId}`)
    .digest("hex");
  return { valid: hmac === expected, orgId };
}

// ─── 8. Gmail OAuth Init ────────────────────────────────────────
export const gmailOAuthInitHttp = onRequest({ invoker: "public" }, async (req, res) => {
  const orgId = (req.query.orgId as string) || "default";
  const state = generateStateToken(orgId);
  const url = getGmailAuthUrl(orgId, state);
  res.redirect(url);
});

// ─── 9. Gmail OAuth Callback ────────────────────────────────────
export const googleOAuthCallbackHttp = onRequest({ invoker: "public" }, async (req, res) => {
  const code = req.query.code as string;
  const state = req.query.state as string;

  if (!code || !state) {
    res.status(400).send("Missing code or state");
    return;
  }

  const { valid, orgId } = verifyStateToken(state);
  if (!valid) {
    res.status(403).send("Invalid state token");
    return;
  }

  try {
    const email = await handleGmailCallback(code, orgId, db);
    const frontendUrl = process.env.FRONTEND_BASE_URL || "https://freight11.com";
    res.redirect(
      `${frontendUrl}/settings?email_connected=gmail&email=${encodeURIComponent(email)}`
    );
  } catch (err) {
    console.error("Gmail OAuth callback error:", err);
    res.status(500).send("Failed to complete Gmail OAuth. Please try again.");
  }
});

// ─── 10. Outlook OAuth Init ─────────────────────────────────────
export const outlookOAuthInitHttp = onRequest({ invoker: "public" }, async (req, res) => {
  const orgId = (req.query.orgId as string) || "default";
  const state = generateStateToken(orgId);
  const url = await getOutlookAuthUrl(orgId, state);
  res.redirect(url);
});

// ─── 11. Outlook OAuth Callback ─────────────────────────────────
export const outlookOAuthCallbackHttp = onRequest({ invoker: "public" }, async (req, res) => {
  const code = req.query.code as string;
  const state = req.query.state as string;

  if (!code || !state) {
    res.status(400).send("Missing code or state");
    return;
  }

  const { valid, orgId } = verifyStateToken(state);
  if (!valid) {
    res.status(403).send("Invalid state token");
    return;
  }

  try {
    const email = await handleOutlookCallback(code, orgId, db);
    const frontendUrl = process.env.FRONTEND_BASE_URL || "https://freight11.com";
    res.redirect(
      `${frontendUrl}/settings?email_connected=outlook&email=${encodeURIComponent(email)}`
    );
  } catch (err) {
    console.error("Outlook OAuth callback error:", err);
    res.status(500).send("Failed to complete Outlook OAuth. Please try again.");
  }
});

// ─── 12. Email Inbox Sync Scheduler ─────────────────────────────
export const syncEmailInboxes = onSchedule(
  { schedule: "every 15 minutes", timeZone: "Europe/London" },
  async () => {
    const connectionsSnap = await db.collection("emailConnections").listDocuments();

    for (const orgRef of connectionsSnap) {
      const orgId = orgRef.id;
      const accountsSnap = await orgRef.collection("accounts").get();

      for (const accountDoc of accountsSnap.docs) {
        const account = accountDoc.data();
        const provider: string = account.provider;

        // Determine sync window: since last sync or 24h ago
        const lastSyncMs =
          account.lastSyncAt?.toMillis?.() || Date.now() - 24 * 60 * 60 * 1000;
        const sinceDate = new Date(lastSyncMs);

        try {
          let emails: Awaited<ReturnType<typeof syncGmailInbox>> = [];

          if (provider === "gmail") {
            const tokens: GmailTokens = {
              accessToken: account.accessToken,
              refreshToken: account.refreshToken,
              expiresAt: account.expiresAt,
            };
            emails = await syncGmailInbox(orgId, tokens, db, sinceDate);
          } else if (provider === "outlook") {
            const tokens: OutlookTokens = {
              accessToken: account.accessToken,
              accountId: account.accountId || "",
              expiresAt: account.expiresAt,
            };
            emails = await syncOutlookInbox(orgId, tokens, db, sinceDate);
          }

          for (const email of emails) {
            const classification = await classifyEmail(email);
            await applyCarrierReply(classification, email, db);
          }

          await accountDoc.ref.update({
            lastSyncAt: admin.firestore.FieldValue.serverTimestamp(),
          });

          console.log(
            `Synced ${emails.length} emails for org=${orgId} provider=${provider}`
          );
        } catch (err) {
          console.error(
            `Email sync failed for org=${orgId} provider=${provider}:`,
            err
          );
        }
      }
    }
  }
);
