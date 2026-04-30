/**
 * Dispute Engine
 *
 * Builds evidence packs, drafts dispute messages,
 * and applies the policy engine for autonomy decisions.
 */
import * as admin from "firebase-admin";
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const DISPUTE_MODEL = process.env.ANCHOR_AI_CHAT_MODEL || "gemini-2.0-flash";

let disputeCounter = 10494; // In production, use a Firestore counter

export async function buildDisputePack(
  lineItem: any,
  invoice: any,
  db: admin.firestore.Firestore
): Promise<any> {
  const disputeRef = `D-${++disputeCounter}`;
  const audit = lineItem.auditResult;

  // Build evidence pack
  const evidencePack = [
    { type: "invoice", label: `Carrier Invoice ${invoice.invoiceNumber}` },
  ];

  for (const evidence of audit.evidenceItems || []) {
    if (evidence.includes("availability")) {
      evidencePack.push({ type: "event", label: evidence });
    } else if (evidence.includes("Pickup") || evidence.includes("gate-out") || evidence.includes("Gate-out")) {
      evidencePack.push({ type: "event", label: evidence });
    } else if (evidence.includes("return") || evidence.includes("Return")) {
      evidencePack.push({ type: "event", label: evidence });
    } else if (evidence.includes("Free-time") || evidence.includes("free-time")) {
      evidencePack.push({ type: "contract", label: evidence });
    } else if (evidence.includes("Rate") || evidence.includes("rate")) {
      evidencePack.push({ type: "rate", label: evidence });
    }
  }

  // Draft dispute message using LLM
  const draftMessage = await draftDisputeMessage(lineItem, invoice, audit);

  // Calculate follow-up date (5 business days)
  const followUpDate = new Date();
  let daysAdded = 0;
  while (daysAdded < 5) {
    followUpDate.setDate(followUpDate.getDate() + 1);
    const day = followUpDate.getDay();
    if (day !== 0 && day !== 6) daysAdded++;
  }

  return {
    disputeRef,
    invoiceLineItemId: lineItem.id,
    invoiceId: invoice.id || invoice.invoiceId,
    invoiceNumber: invoice.invoiceNumber,
    carrier: invoice.carrier,
    containerNumber: lineItem.containerNumber || "",
    shipmentRef: lineItem.matchedShipmentRef || "",
    disputeType: audit.playbookUsed || "other",
    amountChallenged: audit.overchargeAmount || lineItem.amount,
    amountRecovered: 0,
    currency: lineItem.currency,
    evidencePack,
    communications: [],
    followUpDate: followUpDate.toISOString().split("T")[0],
    confidenceScore: audit.confidenceScore,
    confidenceProfile: audit.confidenceProfile,
    reasoning: audit.reasoning,
    draftMessage,
    auditTrail: [
      {
        timestamp: new Date().toISOString(),
        action: "Audit completed",
        detail: audit.disputeReason || audit.reasoning,
        actor: "agent",
        confidenceAtTime: audit.confidenceScore,
      },
      {
        timestamp: new Date().toISOString(),
        action: "Evidence pack assembled",
        detail: `${evidencePack.length} evidence items attached`,
        actor: "agent",
      },
    ],
  };
}

async function draftDisputeMessage(
  lineItem: any,
  invoice: any,
  audit: any
): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({ model: DISPUTE_MODEL });

    const prompt = `You are a freight forwarder's dispute agent. Draft a professional, factual dispute email to the carrier billing team.

Carrier: ${invoice.carrier}
Invoice: ${invoice.invoiceNumber}
Charge type: ${lineItem.chargeType}
Amount: ${lineItem.currency} ${lineItem.amount}
Container: ${lineItem.containerNumber || "N/A"}
Billed days: ${lineItem.billedDays || "N/A"}
Expected days: ${audit.expectedDays ?? "N/A"}
Expected amount: ${audit.expectedAmount ? `${lineItem.currency} ${audit.expectedAmount}` : "N/A"}
Overcharge: ${audit.overchargeAmount ? `${lineItem.currency} ${audit.overchargeAmount}` : "N/A"}

Agent finding: ${audit.disputeReason || audit.reasoning}

Evidence available: ${(audit.evidenceItems || []).join(", ")}

Rules:
- Be professional and factual
- Reference specific dates and evidence
- Request a revised invoice or credit note
- Do not make legal threats
- Do not accuse fraud
- Do not mention regulatory bodies
- Sign as "[Company Name]"
- Keep it concise (under 200 words)`;

    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch {
    // Fallback template if LLM fails
    return `Dear ${invoice.carrier} Billing Team,

We are writing to dispute the ${lineItem.chargeType} charge on invoice ${invoice.invoiceNumber}.

${audit.disputeReason || audit.reasoning}

We request a revised invoice or credit note for the difference.

Kind regards,
[Company Name]`;
  }
}

/**
 * Policy Engine — determines if a dispute can be auto-sent
 */
export function shouldAutoSend(dispute: any, policy: any): boolean {
  // HARD BLOCKS — never override
  if (dispute.reasoning?.toLowerCase().includes("legal")) return false;
  if (dispute.reasoning?.toLowerCase().includes("fraud")) return false;
  if (dispute.reasoning?.toLowerCase().includes("regulator")) return false;

  // Check carrier exclusions
  if (policy.excludedCarriers?.includes(dispute.carrier)) return false;

  // Check amount threshold
  const threshold = policy.autoSendThresholdAmount || 2500;
  if (dispute.amountChallenged > threshold) return false;

  // Check confidence threshold
  const minConfidence = policy.autoSendMinConfidence || 85;
  if (dispute.confidenceScore < minConfidence) return false;

  // Check required evidence
  const requiredTypes = policy.requiredEvidenceTypes || ["invoice", "event"];
  const evidenceTypes = (dispute.evidencePack || []).map((e: any) => e.type);
  for (const req of requiredTypes) {
    if (!evidenceTypes.includes(req)) return false;
  }

  // Check autonomy level
  if (policy.maxAutoDisputeLevel === "draft_only") return false;

  return true;
}
