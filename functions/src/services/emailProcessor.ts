/**
 * Email Processor — Carrier Reply Classifier
 *
 * Uses Gemini to determine whether an incoming email is a carrier's
 * response to a dispute, and extracts the verdict + a one-line summary.
 */
import { GoogleGenerativeAI } from "@google/generative-ai";
import * as admin from "firebase-admin";
import type { RawEmail } from "./gmail";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
const CLASSIFIER_MODEL = process.env.ANCHOR_AI_ACTION_MODEL || "gemini-2.0-flash";

export type CarrierReplyVerdict =
  | "accepted"
  | "rejected"
  | "partial"
  | "info_requested"
  | "not_a_reply";

export interface ClassificationResult {
  isDisputeReply: boolean;
  disputeRef: string | null;
  verdict: CarrierReplyVerdict;
  summary: string;
}

const DISPUTE_REF_PATTERN = /D-\d{5,}/g;

/**
 * Classifies an incoming email and returns structured verdict data.
 * Falls back to regex heuristics if Gemini is unavailable.
 */
export async function classifyEmail(email: RawEmail): Promise<ClassificationResult> {
  const disputeRefs = [
    ...(email.subject.match(DISPUTE_REF_PATTERN) || []),
    ...(email.body.match(DISPUTE_REF_PATTERN) || []),
  ];
  const detectedRef = disputeRefs[0] || null;

  const model = genAI.getGenerativeModel({ model: CLASSIFIER_MODEL });

  const prompt = `You are analyzing an email received by a freight forwarder to determine if it is a carrier's response to a demurrage/detention dispute.

Email subject: ${email.subject}
Email from: ${email.from}
Email body (first 1500 chars):
${email.body.slice(0, 1500)}

Respond with a JSON object in this exact format:
{
  "isDisputeReply": true or false,
  "disputeRef": "D-XXXXX or null",
  "verdict": "accepted" | "rejected" | "partial" | "info_requested" | "not_a_reply",
  "summary": "one sentence summary of what the carrier said"
}

Verdict meanings:
- "accepted": carrier agrees to credit/reverse the charge
- "rejected": carrier refuses the dispute
- "partial": carrier agrees to a partial credit
- "info_requested": carrier is asking for more information
- "not_a_reply": this is not a dispute-related email

Return ONLY the JSON object, no markdown or extra text.`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON in Gemini response");

    const parsed = JSON.parse(jsonMatch[0]) as ClassificationResult;

    // If Gemini didn't find the ref but regex did, merge it in
    if (!parsed.disputeRef && detectedRef) {
      parsed.disputeRef = detectedRef;
    }

    return parsed;
  } catch (err) {
    console.warn("Gemini classifier failed, falling back to heuristics:", err);
    return heuristicClassify(email, detectedRef);
  }
}

function heuristicClassify(
  email: RawEmail,
  disputeRef: string | null
): ClassificationResult {
  const text = `${email.subject} ${email.body}`.toLowerCase();
  const isReply =
    disputeRef !== null ||
    text.includes("dispute") ||
    text.includes("credit note") ||
    text.includes("demurrage") ||
    text.includes("detention");

  if (!isReply) {
    return {
      isDisputeReply: false,
      disputeRef: null,
      verdict: "not_a_reply",
      summary: "Email does not appear to be dispute-related.",
    };
  }

  let verdict: CarrierReplyVerdict = "info_requested";
  if (text.includes("credit note") || text.includes("we accept") || text.includes("agreed")) {
    verdict = "accepted";
  } else if (text.includes("reject") || text.includes("decline") || text.includes("not valid")) {
    verdict = "rejected";
  } else if (text.includes("partial") || text.includes("partially")) {
    verdict = "partial";
  }

  return {
    isDisputeReply: true,
    disputeRef,
    verdict,
    summary: `Carrier replied regarding ${disputeRef || "a dispute"}.`,
  };
}

/**
 * Finds the matching open dispute in Firestore by disputeRef or subject keywords,
 * then updates its status and appends the carrier reply.
 */
export async function applyCarrierReply(
  classification: ClassificationResult,
  email: RawEmail,
  db: admin.firestore.Firestore
): Promise<void> {
  if (!classification.isDisputeReply) return;

  let disputeRef = db.collection("disputes").doc(); // placeholder
  let disputeSnap: admin.firestore.QuerySnapshot | null = null;

  if (classification.disputeRef) {
    const q = db
      .collection("disputes")
      .where("disputeRef", "==", classification.disputeRef)
      .limit(1);
    disputeSnap = await q.get();
  }

  if (!disputeSnap || disputeSnap.empty) {
    console.warn(
      `No matching dispute found for ref: ${classification.disputeRef}`
    );
    return;
  }

  const disputeDoc = disputeSnap.docs[0];
  disputeRef = disputeDoc.ref;

  const verdictToStatus: Record<CarrierReplyVerdict, string> = {
    accepted: "credit_received",
    rejected: "rejected",
    partial: "carrier_responded",
    info_requested: "carrier_responded",
    not_a_reply: "sent",
  };

  const newStatus = verdictToStatus[classification.verdict] || "carrier_responded";

  await disputeRef.update({
    status: newStatus,
    carrierReply: {
      receivedAt: email.receivedAt,
      subject: email.subject,
      body: email.body.slice(0, 3000),
      verdict: classification.verdict,
      summary: classification.summary,
    },
    communications: admin.firestore.FieldValue.arrayUnion({
      id: `msg-${Date.now()}`,
      direction: "inbound",
      channel: "email",
      subject: email.subject,
      body: email.body.slice(0, 3000),
      timestamp: email.receivedAt,
      attachments: [],
    }),
    auditTrail: admin.firestore.FieldValue.arrayUnion({
      timestamp: new Date().toISOString(),
      action: "Carrier reply received",
      detail: `${classification.verdict.toUpperCase()}: ${classification.summary}`,
      actor: "agent",
    }),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  console.log(
    `Dispute ${classification.disputeRef} updated to "${newStatus}" from carrier reply`
  );
}
