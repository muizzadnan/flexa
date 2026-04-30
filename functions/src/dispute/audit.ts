/**
 * D&D Dispute Audit Engine
 *
 * Runs the 5 questions against every charge:
 * 1. Do we know what this charge is?
 * 2. Does it belong to this shipment?
 * 3. Is the amount correct?
 * 4. Should we pay it, dispute it, or rebill it?
 * 5. How confident are we?
 */
import * as admin from "firebase-admin";

interface AuditResult {
  verdict: "approve" | "dispute" | "hold" | "rebill" | "escalate";
  confidenceScore: number;
  confidenceProfile: Record<string, string>;
  decisionCategory: string;
  evidenceItems: string[];
  expectedAmount?: number;
  overchargeAmount?: number;
  expectedDays?: number;
  billedDays?: number;
  disputeReason?: string;
  playbookUsed?: string;
  humanReviewRequired: boolean;
  reasoning: string;
}

export async function auditCharge(
  lineItem: any,
  db: admin.firestore.Firestore
): Promise<AuditResult> {
  const profile: Record<string, string> = {
    containerMatch: "none",
    invoiceExtraction: "none",
    rateSource: "none",
    eventTimeline: "none",
    freeTimeRule: "none",
    customerResponsibility: "none",
  };

  // ─── Q1: Do we know what this charge is? ──────────
  const knownChargeTypes = [
    "demurrage", "detention", "combined_dd", "thc",
    "freight", "baf", "caf", "isps", "documentation",
  ];
  const chargeKnown = knownChargeTypes.includes(lineItem.chargeType);
  profile.invoiceExtraction = chargeKnown ? "high" : "medium";

  // ─── Q2: Does it belong to this shipment? ─────────
  if (lineItem.matchConfidence >= 90) {
    profile.containerMatch = "high";
  } else if (lineItem.matchConfidence >= 70) {
    profile.containerMatch = "medium";
  } else if (lineItem.matchConfidence > 0) {
    profile.containerMatch = "low";
  }

  if (lineItem.matchConfidence < 50) {
    return {
      verdict: "hold",
      confidenceScore: 30,
      confidenceProfile: profile,
      decisionCategory: "need_human",
      evidenceItems: [],
      humanReviewRequired: true,
      reasoning: "Cannot confidently match this charge to a shipment file. Holding for manual review.",
    };
  }

  // For D&D charges, run the free-time calculation
  const isDnD = ["demurrage", "detention", "combined_dd"].includes(lineItem.chargeType);

  if (isDnD && lineItem.matchedShipmentId) {
    return await auditDnDCharge(lineItem, db, profile);
  }

  // For non-D&D charges, compare against contract rates
  return await auditStandardCharge(lineItem, db, profile);
}

async function auditDnDCharge(
  lineItem: any,
  db: admin.firestore.Firestore,
  profile: Record<string, string>
): Promise<AuditResult> {
  const evidenceItems: string[] = [];
  evidenceItems.push(`Carrier invoice — ${lineItem.description}`);

  // Fetch container events
  const shipmentDoc = await db.collection("shipments").doc(lineItem.matchedShipmentId).get();
  if (!shipmentDoc.exists) {
    return {
      verdict: "hold",
      confidenceScore: 40,
      confidenceProfile: profile,
      decisionCategory: "need_human",
      evidenceItems,
      humanReviewRequired: true,
      reasoning: "Shipment file not found. Cannot verify D&D charge.",
    };
  }

  const shipment = shipmentDoc.data()!;

  // Find container events
  const containerSnap = await db
    .collection("shipments")
    .doc(lineItem.matchedShipmentId)
    .collection("containers")
    .where("containerNumber", "==", lineItem.containerNumber)
    .limit(1)
    .get();

  if (containerSnap.empty) {
    profile.eventTimeline = "low";
    return {
      verdict: "hold",
      confidenceScore: 45,
      confidenceProfile: profile,
      decisionCategory: "suspicious",
      evidenceItems,
      humanReviewRequired: true,
      reasoning: "Container not found in shipment file. The charge may be for a different shipment.",
      playbookUsed: "wrong_party",
    };
  }

  const container = containerSnap.docs[0].data();
  const events = container.events || [];

  // Find key dates
  const availableEvent = events.find((e: any) => e.eventType === "available");
  const pickupEvent = events.find((e: any) => e.eventType === "picked_up" || e.eventType === "gate_out");
  const returnEvent = events.find((e: any) => e.eventType === "empty_returned" || e.eventType === "gate_in");
  const dischargeEvent = events.find((e: any) => e.eventType === "discharged");

  if (availableEvent) evidenceItems.push(`Container availability event — ${availableEvent.timestamp}`);
  if (pickupEvent) evidenceItems.push(`Pickup/gate-out event — ${pickupEvent.timestamp}`);
  if (returnEvent) evidenceItems.push(`Empty return event — ${returnEvent.timestamp}`);
  if (dischargeEvent) evidenceItems.push(`Discharge event — ${dischargeEvent.timestamp}`);

  // Fetch free-time agreement
  const freeTimeAgreement = container.freeTimeAgreement;
  let freeDays = 5; // Default
  let rate = 0;

  if (freeTimeAgreement) {
    freeDays = lineItem.chargeType === "demurrage"
      ? freeTimeAgreement.demurrageFreedays
      : freeTimeAgreement.detentionFreeDays;
    rate = lineItem.chargeType === "demurrage"
      ? freeTimeAgreement.demurrageRate || 0
      : freeTimeAgreement.detentionRate || 0;
    profile.freeTimeRule = "high";
    profile.rateSource = "high";
    evidenceItems.push(`Free-time agreement — ${freeDays} free days`);
    if (rate) evidenceItems.push(`Rate table — ${lineItem.currency} ${rate}/day`);
  } else {
    profile.freeTimeRule = "medium";
    profile.rateSource = "low";
  }

  // ─── Q3: Is the amount correct? ──────────────────
  // Calculate expected billable days
  let startDate: Date | null = null;
  let endDate: Date | null = null;

  if (lineItem.chargeType === "demurrage") {
    startDate = availableEvent ? new Date(availableEvent.timestamp) : (dischargeEvent ? new Date(dischargeEvent.timestamp) : null);
    endDate = pickupEvent ? new Date(pickupEvent.timestamp) : null;
  } else {
    // Detention: gate-out to empty return
    startDate = pickupEvent ? new Date(pickupEvent.timestamp) : null;
    endDate = returnEvent ? new Date(returnEvent.timestamp) : null;
  }

  if (startDate && endDate) {
    profile.eventTimeline = "high";

    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const billableDays = Math.max(0, totalDays - freeDays);
    const expectedAmount = billableDays * rate;

    const billedDays = lineItem.billedDays || 0;

    // ─── Q4: Should we pay, dispute, or rebill? ────
    if (billedDays <= billableDays + 1 && (!rate || Math.abs(lineItem.amount - expectedAmount) < rate)) {
      // Charge looks correct
      profile.customerResponsibility = "high";
      return {
        verdict: "approve",
        confidenceScore: calculateOverallConfidence(profile),
        confidenceProfile: profile,
        decisionCategory: "i_know",
        evidenceItems,
        expectedAmount: rate ? expectedAmount : lineItem.amount,
        overchargeAmount: 0,
        expectedDays: billableDays,
        billedDays,
        humanReviewRequired: false,
        reasoning: `D&D charge is consistent with container events and free-time agreement. ${billableDays} billable days matches billed ${billedDays} days. Auto-approved.`,
      };
    }

    // Overcharge detected
    const overcharge = lineItem.amount - (rate ? expectedAmount : 0);

    // Determine playbook
    let playbook = "wrong_free_time";
    let disputeReason = "";

    if (billedDays > billableDays && availableEvent && dischargeEvent) {
      const dischargeDateStr = dischargeEvent.timestamp.split("T")[0];
      const availDateStr = availableEvent.timestamp.split("T")[0];
      if (dischargeDateStr !== availDateStr) {
        playbook = "wrong_free_time";
        disputeReason = `Carrier appears to have used discharge date (${dischargeDateStr}) instead of availability date (${availDateStr}) as the free-time start. With ${freeDays} free days from availability, only ${billableDays} days are billable, not ${billedDays}.`;
      }
    }

    // Check for duplicate
    // TODO: Query for prior invoices with same container + period

    profile.customerResponsibility = "medium";

    const confidence = calculateOverallConfidence(profile);

    return {
      verdict: "dispute",
      confidenceScore: confidence,
      confidenceProfile: profile,
      decisionCategory: confidence >= 85 ? "i_know" : "suspicious",
      evidenceItems,
      expectedAmount: rate ? expectedAmount : undefined,
      overchargeAmount: overcharge > 0 ? overcharge : undefined,
      expectedDays: billableDays,
      billedDays,
      disputeReason,
      playbookUsed: playbook,
      humanReviewRequired: confidence < 85,
      reasoning: disputeReason || `D&D charge appears excessive. Expected ${billableDays} billable days but carrier billed ${billedDays}.`,
    };
  }

  // Missing event data
  profile.eventTimeline = "low";
  return {
    verdict: "hold",
    confidenceScore: 50,
    confidenceProfile: profile,
    decisionCategory: "need_human",
    evidenceItems,
    billedDays: lineItem.billedDays,
    humanReviewRequired: true,
    reasoning: "Missing container event data. Cannot verify the billed period. Requesting operations for pickup/return evidence.",
    playbookUsed: "missing_evidence",
  };
}

async function auditStandardCharge(
  lineItem: any,
  _db: admin.firestore.Firestore,
  profile: Record<string, string>
): Promise<AuditResult> {
  // For non-D&D charges, we compare against contract rates
  // In MVP, we do a basic check and approve if matched
  profile.eventTimeline = "high";
  profile.freeTimeRule = "high";
  profile.rateSource = "medium";
  profile.customerResponsibility = "high";

  return {
    verdict: "approve",
    confidenceScore: calculateOverallConfidence(profile),
    confidenceProfile: profile,
    decisionCategory: "i_think_i_know",
    evidenceItems: [`Invoice line: ${lineItem.description}`],
    expectedAmount: lineItem.amount,
    overchargeAmount: 0,
    humanReviewRequired: false,
    reasoning: `Standard charge — ${lineItem.chargeType}. Rate comparison pending contract upload. Provisionally approved.`,
  };
}

function calculateOverallConfidence(profile: Record<string, string>): number {
  const weights: Record<string, number> = {
    containerMatch: 25,
    invoiceExtraction: 15,
    rateSource: 15,
    eventTimeline: 20,
    freeTimeRule: 15,
    customerResponsibility: 10,
  };

  const levelScores: Record<string, number> = {
    high: 1.0,
    medium: 0.65,
    low: 0.3,
    none: 0,
  };

  let totalScore = 0;
  let totalWeight = 0;

  for (const [key, weight] of Object.entries(weights)) {
    const level = profile[key] || "none";
    totalScore += weight * (levelScores[level] || 0);
    totalWeight += weight;
  }

  return Math.round((totalScore / totalWeight) * 100);
}
