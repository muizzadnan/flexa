/**
 * Freight Advocate — Mock Data
 * Realistic sample data for the MVP demo
 */
import type {
  DailyReport,
  CarrierInvoice,
  Dispute,
  DisputePolicy,
  Shipment,
} from "@/types";

export const mockDailyReport: DailyReport = {
  id: "rpt-2026-04-30",
  date: "2026-04-30",
  invoicesReviewed: 186,
  chargesChallenged: 23,
  disputesSent: 17,
  disputesDraftedForApproval: 6,
  invoicesOnHold: 19,
  creditNotesReceived: 8,
  autoCleared: 214,
  moneyProtected: {
    overchargesChallenged: 31480,
    creditNotesRecovered: 9240,
    duplicateFeesBlocked: 4180,
    missedRebillsFound: 6700,
    highRiskBlocked: 0,
    currency: "GBP",
  },
  needsReview: [
    {
      id: "rev-1",
      carrier: "MSC",
      chargeType: "Detention",
      amount: 3900,
      currency: "GBP",
      reason: "Contract language is ambiguous — clause 14.2 does not specify detention start trigger",
      invoiceId: "inv-001",
      lineItemId: "li-001",
    },
    {
      id: "rev-2",
      carrier: "ONE",
      chargeType: "Demurrage",
      amount: 1250,
      currency: "GBP",
      reason: "Missing terminal availability event — cannot verify free-time start date",
      invoiceId: "inv-002",
      lineItemId: "li-002",
    },
    {
      id: "rev-3",
      carrier: "CMA CGM",
      chargeType: "Port Congestion Surcharge",
      amount: 780,
      currency: "GBP",
      reason: "Carrier is a strategic account — dispute may impact Q3 rate negotiation",
      invoiceId: "inv-003",
      lineItemId: "li-003",
    },
  ],
  createdAt: "2026-04-30T07:00:00Z",
};

export const mockInvoices: CarrierInvoice[] = [
  {
    id: "inv-001",
    invoiceNumber: "MSC-INV-224871",
    carrier: "MSC",
    invoiceDate: "2026-04-25",
    dueDate: "2026-05-25",
    totalAmount: 4650,
    currency: "GBP",
    lineItems: [
      {
        id: "li-001",
        invoiceId: "inv-001",
        chargeType: "detention",
        containerNumber: "MSCU7654321",
        amount: 3900,
        currency: "GBP",
        billedDays: 10,
        freeTimeStart: "2026-04-10",
        freeTimeEnd: "2026-04-14",
        description: "DETENTION CHARGE - 10 DAYS @ GBP 390/DAY",
        matchedShipmentRef: "IMP-240981",
        matchedShipmentId: "ship-001",
        matchConfidence: 94,
        auditResult: {
          verdict: "dispute",
          confidenceScore: 86,
          confidenceProfile: {
            containerMatch: "high",
            invoiceExtraction: "high",
            rateSource: "high",
            eventTimeline: "medium",
            freeTimeRule: "high",
            customerResponsibility: "low",
            overall: 86,
          },
          decisionCategory: "suspicious",
          evidenceItems: [
            "Carrier invoice MSC-INV-224871",
            "Container gate-out event: 2026-04-16",
            "Empty return event: 2026-04-20",
            "Free-time agreement: 5 free days from gate-out",
            "Rate table: GBP 390/day after free time",
          ],
          expectedAmount: 0,
          overchargeAmount: 3900,
          expectedDays: 0,
          billedDays: 10,
          disputeReason:
            "Carrier billed 10 detention days from 2026-04-10. However, container was only gated out on 2026-04-16 and returned empty on 2026-04-20. With 5 free days from gate-out, no detention should be billable. The carrier appears to have used the wrong start date.",
          playbookUsed: "wrong_free_time",
          humanReviewRequired: true,
          reasoning:
            "Container match is strong and invoice extraction is clean. The event timeline shows the carrier used discharge date (Apr 10) instead of gate-out date (Apr 16) as the detention start. However, customer responsibility is unclear — the quote says 'local charges at cost' but doesn't explicitly mention detention. Escalating because customer responsibility is ambiguous.",
          createdAt: "2026-04-30T07:15:00Z",
        },
        createdAt: "2026-04-30T07:10:00Z",
      },
      {
        id: "li-001b",
        invoiceId: "inv-001",
        chargeType: "thc",
        containerNumber: "MSCU7654321",
        amount: 750,
        currency: "GBP",
        description: "TERMINAL HANDLING CHARGE - 40HC",
        matchedShipmentRef: "IMP-240981",
        matchedShipmentId: "ship-001",
        matchConfidence: 97,
        auditResult: {
          verdict: "approve",
          confidenceScore: 96,
          confidenceProfile: {
            containerMatch: "high",
            invoiceExtraction: "high",
            rateSource: "high",
            eventTimeline: "high",
            freeTimeRule: "high",
            customerResponsibility: "high",
            overall: 96,
          },
          decisionCategory: "i_know",
          evidenceItems: ["Contract rate table confirms GBP 750 THC for 40HC"],
          expectedAmount: 750,
          overchargeAmount: 0,
          humanReviewRequired: false,
          reasoning:
            "THC matches contract rate for 40HC containers. Auto-approved.",
          createdAt: "2026-04-30T07:15:00Z",
        },
        createdAt: "2026-04-30T07:10:00Z",
      },
    ],
    rawDocumentUrl: "/documents/msc-inv-224871.pdf",
    extractionConfidence: 94,
    status: "audited",
    complianceFlags: {
      fmcTimely: true,
      requiredFieldsPresent: true,
      noDualBilling: null,
      invoiceContainsDispInfo: true,
    },
    createdAt: "2026-04-30T07:00:00Z",
    updatedAt: "2026-04-30T07:15:00Z",
    processedAt: "2026-04-30T07:15:00Z",
  },
  {
    id: "inv-004",
    invoiceNumber: "HLCU-77891",
    carrier: "Hapag-Lloyd",
    invoiceDate: "2026-04-22",
    dueDate: "2026-05-22",
    totalAmount: 1850,
    currency: "USD",
    lineItems: [
      {
        id: "li-004",
        invoiceId: "inv-004",
        chargeType: "detention",
        containerNumber: "HLBU7654321",
        amount: 1850,
        currency: "USD",
        billedDays: 10,
        freeTimeStart: "2026-04-08",
        freeTimeEnd: "2026-04-12",
        description: "DETENTION - CONTAINER HLBU7654321 - 10 DAYS",
        matchedShipmentRef: "EXP-240981",
        matchedShipmentId: "ship-002",
        matchConfidence: 96,
        auditResult: {
          verdict: "dispute",
          confidenceScore: 93,
          confidenceProfile: {
            containerMatch: "high",
            invoiceExtraction: "high",
            rateSource: "high",
            eventTimeline: "high",
            freeTimeRule: "high",
            customerResponsibility: "medium",
            overall: 93,
          },
          decisionCategory: "i_know",
          evidenceItems: [
            "Carrier invoice HLCU-77891",
            "Container availability event: 2026-04-14",
            "Pickup event: 2026-04-16",
            "Empty return event: 2026-04-20",
            "Free-time agreement: 5 days from availability",
            "Rate table: USD 185/day",
          ],
          expectedAmount: 740,
          overchargeAmount: 1110,
          expectedDays: 4,
          billedDays: 10,
          disputeReason:
            "Carrier billed 10 detention days, but file evidence supports only 4 billable days after free time. Terminal availability began on 14 April, not 8 April as invoiced.",
          playbookUsed: "wrong_free_time",
          humanReviewRequired: false,
          reasoning:
            "All evidence is strong. Container availability started 14 Apr, not 8 Apr. With 5 free days, detention begins 19 Apr. Empty returned 20 Apr = 1 day billable at most. Carrier overcharged significantly. Auto-dispute sent because amount is under $2,500 and confidence is 93%.",
          createdAt: "2026-04-30T07:20:00Z",
        },
        createdAt: "2026-04-30T07:18:00Z",
      },
    ],
    rawDocumentUrl: "/documents/hlcu-77891.pdf",
    extractionConfidence: 97,
    status: "disputed",
    complianceFlags: {
      fmcTimely: true,
      requiredFieldsPresent: true,
      noDualBilling: true,
      invoiceContainsDispInfo: true,
    },
    createdAt: "2026-04-30T07:18:00Z",
    updatedAt: "2026-04-30T07:25:00Z",
    processedAt: "2026-04-30T07:25:00Z",
  },
  {
    id: "inv-005",
    invoiceNumber: "MAEU-INV-88421",
    carrier: "Maersk",
    invoiceDate: "2026-04-20",
    dueDate: "2026-05-20",
    totalAmount: 2340,
    currency: "USD",
    lineItems: [
      {
        id: "li-005",
        invoiceId: "inv-005",
        chargeType: "demurrage",
        containerNumber: "MSKU1234567",
        amount: 1590,
        currency: "USD",
        billedDays: 7,
        description: "DEMURRAGE - 7 DAYS @ USD 227.14/DAY",
        matchedShipmentRef: "IMP-241102",
        matchedShipmentId: "ship-003",
        matchConfidence: 98,
        auditResult: {
          verdict: "dispute",
          confidenceScore: 91,
          confidenceProfile: {
            containerMatch: "high",
            invoiceExtraction: "high",
            rateSource: "high",
            eventTimeline: "high",
            freeTimeRule: "high",
            customerResponsibility: "high",
            overall: 91,
          },
          decisionCategory: "auto_fixed",
          evidenceItems: [
            "Carrier invoice MAEU-INV-88421",
            "Terminal availability: 2026-04-12",
            "Gate-out: 2026-04-18",
            "Free-time agreement: 4 free days",
            "Correct billable days: 3",
          ],
          expectedAmount: 680,
          overchargeAmount: 910,
          expectedDays: 3,
          billedDays: 7,
          disputeReason:
            "Maersk billed 7 demurrage days, but the shipment file supports only 3 billable days after free time.",
          playbookUsed: "wrong_free_time",
          humanReviewRequired: false,
          reasoning:
            "Clear overcharge. Terminal availability 12 Apr + 4 free days = demurrage starts 16 Apr. Gate-out 18 Apr = 3 billable days, not 7. Auto-disputed.",
          createdAt: "2026-04-30T07:30:00Z",
        },
        createdAt: "2026-04-30T07:28:00Z",
      },
      {
        id: "li-005b",
        invoiceId: "inv-005",
        chargeType: "freight",
        containerNumber: "MSKU1234567",
        amount: 750,
        currency: "USD",
        description: "OCEAN FREIGHT - FAR EAST TO FELIXSTOWE - 40HC",
        matchedShipmentRef: "IMP-241102",
        matchedShipmentId: "ship-003",
        matchConfidence: 98,
        auditResult: {
          verdict: "approve",
          confidenceScore: 98,
          confidenceProfile: {
            containerMatch: "high",
            invoiceExtraction: "high",
            rateSource: "high",
            eventTimeline: "high",
            freeTimeRule: "high",
            customerResponsibility: "high",
            overall: 98,
          },
          decisionCategory: "i_know",
          evidenceItems: ["Contract rate matches"],
          expectedAmount: 750,
          overchargeAmount: 0,
          humanReviewRequired: false,
          reasoning: "Freight rate matches contract. Auto-approved.",
          createdAt: "2026-04-30T07:30:00Z",
        },
        createdAt: "2026-04-30T07:28:00Z",
      },
    ],
    rawDocumentUrl: "/documents/maeu-inv-88421.pdf",
    extractionConfidence: 96,
    status: "disputed",
    complianceFlags: {
      fmcTimely: true,
      requiredFieldsPresent: true,
      noDualBilling: true,
      invoiceContainsDispInfo: true,
    },
    createdAt: "2026-04-30T07:28:00Z",
    updatedAt: "2026-04-30T07:35:00Z",
    processedAt: "2026-04-30T07:35:00Z",
  },
];

export const mockDisputes: Dispute[] = [
  {
    id: "disp-001",
    disputeRef: "D-10492",
    invoiceLineItemId: "li-004",
    invoiceId: "inv-004",
    invoiceNumber: "HLCU-77891",
    carrier: "Hapag-Lloyd",
    containerNumber: "HLBU7654321",
    shipmentRef: "EXP-240981",
    disputeType: "wrong_free_time",
    status: "sent",
    autonomyLevel: "send_within_policy",
    amountChallenged: 1110,
    amountRecovered: 0,
    currency: "USD",
    evidencePack: [
      { type: "invoice", label: "Carrier Invoice HLCU-77891" },
      { type: "event", label: "Container Availability Event — 14 Apr 2026" },
      { type: "event", label: "Pickup Event — 16 Apr 2026" },
      { type: "event", label: "Empty Return Event — 20 Apr 2026" },
      { type: "contract", label: "Free-Time Agreement — 5 days" },
      { type: "rate", label: "Rate Table — USD 185/day" },
    ],
    communications: [
      {
        id: "msg-001",
        direction: "outbound",
        channel: "email",
        subject: "Dispute — Invoice HLCU-77891 — Container HLBU7654321",
        body: `Dear Hapag-Lloyd Billing Team,

We are writing to dispute the following charge on invoice HLCU-77891:

Charge: Detention
Amount: $1,850
Container: HLBU7654321
Billed period: 08 Apr – 20 Apr 2026 (10 days)

Based on our records, the container was available from 14 April 2026, not 08 April. With 5 free days from availability, the billable detention period should be 19 Apr – 20 Apr (1 day), resulting in a corrected charge of $185.

Please see attached supporting documentation including terminal availability records and empty return confirmation.

We request a revised invoice or credit note for $1,665.

Kind regards,
Freight Advocate (Automated Dispute — Ref: D-10492)`,
        timestamp: "2026-04-30T07:25:00Z",
        attachments: ["hlcu-77891.pdf", "evidence-pack-D-10492.pdf"],
      },
    ],
    followUpDate: "2026-05-07",
    auditTrail: [
      {
        timestamp: "2026-04-30T07:20:00Z",
        action: "Audit completed",
        detail: "Identified overcharge of $1,110 — wrong free-time start date used by carrier",
        actor: "agent",
        confidenceAtTime: 93,
      },
      {
        timestamp: "2026-04-30T07:22:00Z",
        action: "Evidence pack assembled",
        detail: "6 evidence items attached including availability event and free-time agreement",
        actor: "agent",
      },
      {
        timestamp: "2026-04-30T07:23:00Z",
        action: "Policy check passed",
        detail: "Amount ($1,110) under auto-send threshold ($2,500). Confidence (93%) above minimum (85%). All required evidence present.",
        actor: "agent",
      },
      {
        timestamp: "2026-04-30T07:25:00Z",
        action: "Dispute sent",
        detail: "Emailed dispute to Hapag-Lloyd billing team. Follow-up scheduled for 07 May 2026.",
        actor: "agent",
      },
    ],
    confidenceScore: 93,
    confidenceProfile: {
      containerMatch: "high",
      invoiceExtraction: "high",
      rateSource: "high",
      eventTimeline: "high",
      freeTimeRule: "high",
      customerResponsibility: "medium",
      overall: 93,
    },
    reasoning:
      "All evidence is strong. Container availability started 14 Apr, not 8 Apr. With 5 free days, detention begins 19 Apr. Empty returned 20 Apr = 1 day billable. Carrier overcharged by $1,665. Auto-disputed because amount is under $2,500 and confidence is 93%.",
    draftMessage: "",
    createdAt: "2026-04-30T07:22:00Z",
    updatedAt: "2026-04-30T07:25:00Z",
  },
  {
    id: "disp-002",
    disputeRef: "D-10493",
    invoiceLineItemId: "li-005",
    invoiceId: "inv-005",
    invoiceNumber: "MAEU-INV-88421",
    carrier: "Maersk",
    containerNumber: "MSKU1234567",
    shipmentRef: "IMP-241102",
    disputeType: "wrong_free_time",
    status: "sent",
    autonomyLevel: "send_within_policy",
    amountChallenged: 910,
    amountRecovered: 0,
    currency: "USD",
    evidencePack: [
      { type: "invoice", label: "Carrier Invoice MAEU-INV-88421" },
      { type: "event", label: "Terminal Availability — 12 Apr 2026" },
      { type: "event", label: "Gate-out — 18 Apr 2026" },
      { type: "contract", label: "Free-Time Agreement — 4 days" },
    ],
    communications: [
      {
        id: "msg-002",
        direction: "outbound",
        channel: "email",
        subject: "Dispute — Invoice MAEU-INV-88421 — Container MSKU1234567",
        body: `Dear Maersk Billing Team,

We dispute the demurrage charge on invoice MAEU-INV-88421.

Maersk billed 7 demurrage days, but the shipment file supports only 3 billable days after free time.

Terminal availability began on 12 April. With 4 free days, demurrage starts 16 April. Gate-out was 18 April = 3 billable days, not 7.

We request a revised invoice or credit note for $910.

Kind regards,
Freight Advocate (Automated Dispute — Ref: D-10493)`,
        timestamp: "2026-04-30T07:35:00Z",
        attachments: ["maeu-inv-88421.pdf", "evidence-pack-D-10493.pdf"],
      },
    ],
    followUpDate: "2026-05-07",
    auditTrail: [
      {
        timestamp: "2026-04-30T07:30:00Z",
        action: "Audit completed",
        detail: "Overcharge of $910 detected — carrier billed 7 days, only 3 are supported",
        actor: "agent",
        confidenceAtTime: 91,
      },
      {
        timestamp: "2026-04-30T07:33:00Z",
        action: "Evidence pack assembled",
        detail: "4 evidence items attached",
        actor: "agent",
      },
      {
        timestamp: "2026-04-30T07:35:00Z",
        action: "Dispute sent automatically",
        detail: "Amount under threshold, confidence above minimum. Emailed Maersk.",
        actor: "agent",
      },
    ],
    confidenceScore: 91,
    confidenceProfile: {
      containerMatch: "high",
      invoiceExtraction: "high",
      rateSource: "high",
      eventTimeline: "high",
      freeTimeRule: "high",
      customerResponsibility: "high",
      overall: 91,
    },
    reasoning:
      "Clear overcharge. Terminal availability 12 Apr + 4 free days = demurrage starts 16 Apr. Gate-out 18 Apr = 3 billable days, not 7. Auto-disputed.",
    draftMessage: "",
    createdAt: "2026-04-30T07:33:00Z",
    updatedAt: "2026-04-30T07:35:00Z",
  },
  {
    id: "disp-003",
    disputeRef: "D-10494",
    invoiceLineItemId: "li-001",
    invoiceId: "inv-001",
    invoiceNumber: "MSC-INV-224871",
    carrier: "MSC",
    containerNumber: "MSCU7654321",
    shipmentRef: "IMP-240981",
    disputeType: "wrong_free_time",
    status: "pending_approval",
    autonomyLevel: "draft_only",
    amountChallenged: 3900,
    amountRecovered: 0,
    currency: "GBP",
    evidencePack: [
      { type: "invoice", label: "Carrier Invoice MSC-INV-224871" },
      { type: "event", label: "Gate-out Event — 16 Apr 2026" },
      { type: "event", label: "Empty Return — 20 Apr 2026" },
      { type: "contract", label: "Free-Time Agreement — 5 free days" },
    ],
    communications: [],
    auditTrail: [
      {
        timestamp: "2026-04-30T07:15:00Z",
        action: "Audit completed",
        detail: "Potential overcharge of £3,900. Carrier appears to have used wrong start date for detention.",
        actor: "agent",
        confidenceAtTime: 86,
      },
      {
        timestamp: "2026-04-30T07:17:00Z",
        action: "Dispute drafted — awaiting approval",
        detail: "Customer responsibility is unclear. Quote says 'local charges at cost' but does not mention detention. Drafting dispute but not sending.",
        actor: "agent",
      },
    ],
    confidenceScore: 86,
    confidenceProfile: {
      containerMatch: "high",
      invoiceExtraction: "high",
      rateSource: "high",
      eventTimeline: "medium",
      freeTimeRule: "high",
      customerResponsibility: "low",
      overall: 86,
    },
    reasoning:
      "I drafted a dispute for this charge, but I need AP approval before sending because customer responsibility is unclear — the quote says 'local charges at cost' but does not explicitly mention detention.",
    draftMessage: `Dear MSC Billing Team,

We are writing to dispute the detention charge on invoice MSC-INV-224871 for container MSCU7654321.

The invoice bills 10 detention days from 10 April 2026. Our records show the container was gated out on 16 April and returned empty on 20 April. With 5 free days from gate-out, we believe no detention is billable.

We request a full credit for £3,900 or a revised invoice reflecting the correct timeline.

Kind regards,
[Company Name]`,
    createdAt: "2026-04-30T07:17:00Z",
    updatedAt: "2026-04-30T07:17:00Z",
  },
];

export const mockPolicy: DisputePolicy = {
  id: "pol-001",
  orgId: "org-001",
  autoSendThresholdAmount: 2500,
  autoSendMinConfidence: 85,
  autoSendCurrency: "USD",
  requiredEvidenceTypes: ["invoice", "event", "contract"],
  excludedCarriers: [],
  excludedCustomers: [],
  maxAutoDisputeLevel: "send_within_policy",
  followUpDays: 5,
  escalationAmountThreshold: 5000,
  legalEscalationBlocked: true,
  createdAt: "2026-04-01T00:00:00Z",
  updatedAt: "2026-04-01T00:00:00Z",
};

// Activity feed for the dashboard
export interface ActivityItem {
  id: string;
  timestamp: string;
  icon: string;
  title: string;
  detail: string;
  type: "dispute_sent" | "credit_received" | "escalation" | "approval_needed" | "auto_cleared" | "invoice_processed";
}

export const mockActivity: ActivityItem[] = [
  {
    id: "act-1",
    timestamp: "2026-04-30T07:35:00Z",
    icon: "⚔️",
    title: "Dispute auto-sent to Maersk",
    detail: "Invoice MAEU-INV-88421 — $910 overcharge challenged (D-10493)",
    type: "dispute_sent",
  },
  {
    id: "act-2",
    timestamp: "2026-04-30T07:25:00Z",
    icon: "⚔️",
    title: "Dispute auto-sent to Hapag-Lloyd",
    detail: "Invoice HLCU-77891 — $1,110 overcharge challenged (D-10492)",
    type: "dispute_sent",
  },
  {
    id: "act-3",
    timestamp: "2026-04-30T07:17:00Z",
    icon: "✋",
    title: "Dispute drafted — needs your approval",
    detail: "MSC detention £3,900 — customer responsibility unclear (D-10494)",
    type: "approval_needed",
  },
  {
    id: "act-4",
    timestamp: "2026-04-30T07:15:00Z",
    icon: "✅",
    title: "214 invoices auto-cleared",
    detail: "All charges matched contracts and shipment files. Safe to pay.",
    type: "auto_cleared",
  },
  {
    id: "act-5",
    timestamp: "2026-04-29T16:40:00Z",
    icon: "💰",
    title: "Credit note received from Evergreen",
    detail: "£2,100 recovered on dispute D-10481 — duplicate detention charge",
    type: "credit_received",
  },
  {
    id: "act-6",
    timestamp: "2026-04-29T14:20:00Z",
    icon: "🔴",
    title: "Payment-risk escalation",
    detail: "ZIM invoice ZIM-88291 — suspected duplicate across two shipment files",
    type: "escalation",
  },
];
