/**
 * Freight Advocate — Core Type Definitions
 * Data models for the entire system
 */

// ─── Enums & Constants ──────────────────────────────────────────────

export type ConfidenceLevel = "high" | "medium" | "low" | "none";

export type AuditVerdict =
  | "approve"
  | "dispute"
  | "hold"
  | "rebill"
  | "escalate";

export type DisputeStatus =
  | "drafted"
  | "pending_approval"
  | "sent"
  | "carrier_responded"
  | "resolved"
  | "rejected"
  | "escalated"
  | "credit_received";

export type AutonomyLevel =
  | "draft_only"
  | "send_within_policy"
  | "negotiate"
  | "escalate";

export type ChargeType =
  | "demurrage"
  | "detention"
  | "combined_dd"
  | "thc"
  | "freight"
  | "baf"
  | "caf"
  | "isps"
  | "documentation"
  | "seal"
  | "vgm"
  | "port_congestion"
  | "peak_season"
  | "war_risk"
  | "low_sulphur"
  | "other";

export type DisputeType =
  | "wrong_rate"
  | "wrong_free_time"
  | "duplicate"
  | "late_invoice"
  | "wrong_party"
  | "carrier_delay"
  | "missing_evidence"
  | "customs_hold"
  | "no_return_appointment"
  | "other";

export type InvoiceStatus =
  | "uploaded"
  | "extracting"
  | "extracted"
  | "matching"
  | "matched"
  | "auditing"
  | "audited"
  | "disputed"
  | "approved"
  | "paid"
  | "error";

export type ContainerEventType =
  | "discharged"
  | "available"
  | "gate_out"
  | "picked_up"
  | "empty_returned"
  | "gate_in"
  | "customs_hold"
  | "customs_released"
  | "loaded";

export type AgentDecisionCategory =
  | "i_know"           // I know what this is
  | "i_think_i_know"   // I think I know what this is
  | "suspicious"       // I found something suspicious
  | "need_human"       // I need a human
  | "auto_fixed";      // I already fixed it within policy

// ─── Core Data Models ───────────────────────────────────────────────

export interface Shipment {
  id: string;
  shipmentRef: string;
  customer: string;
  origin: string;
  destination: string;
  carrier: string;
  vesselName?: string;
  voyageNumber?: string;
  bookingRef?: string;
  blNumber?: string;
  etd?: string;
  eta?: string;
  status: string;
  containers: Container[];
  createdAt: string;
  updatedAt: string;
}

export interface Container {
  id: string;
  containerNumber: string;
  sizeType: string; // 20GP, 40HC, etc.
  shipmentId: string;
  events: ContainerEvent[];
  freeTimeAgreement?: FreeTimeAgreement;
  currentStatus: string;
}

export interface ContainerEvent {
  id: string;
  eventType: ContainerEventType;
  timestamp: string;
  source: string;
  confidence: ConfidenceLevel;
  evidenceDocId?: string;
  location?: string;
  notes?: string;
}

export interface FreeTimeAgreement {
  id: string;
  carrier: string;
  demurrageFreedays: number;
  detentionFreeDays: number;
  combinedFreeDays?: number;
  demurrageRate: number;
  detentionRate: number;
  currency: string;
  validFrom: string;
  validTo: string;
  contractRef?: string;
  notes?: string;
}

// ─── Invoice Models ─────────────────────────────────────────────────

export interface CarrierInvoice {
  id: string;
  invoiceNumber: string;
  carrier: string;
  invoiceDate: string;
  dueDate?: string;
  totalAmount: number;
  currency: string;
  lineItems: InvoiceLineItem[];
  rawDocumentUrl: string;
  extractionConfidence: number;
  status: InvoiceStatus;
  complianceFlags: ComplianceFlags;
  createdAt: string;
  updatedAt: string;
  processedAt?: string;
}

export interface InvoiceLineItem {
  id: string;
  invoiceId: string;
  chargeType: ChargeType;
  containerNumber?: string;
  amount: number;
  currency: string;
  billedDays?: number;
  freeTimeStart?: string;
  freeTimeEnd?: string;
  description: string;
  matchedShipmentRef?: string;
  matchedShipmentId?: string;
  matchConfidence: number;
  auditResult?: AuditResult;
  createdAt: string;
}

export interface ComplianceFlags {
  fmcTimely: boolean | null;       // Issued within 30 days
  requiredFieldsPresent: boolean;
  noDualBilling: boolean | null;
  invoiceContainsDispInfo: boolean;
}

// ─── Audit Models ───────────────────────────────────────────────────

export interface AuditResult {
  verdict: AuditVerdict;
  confidenceScore: number;
  confidenceProfile: ConfidenceProfile;
  decisionCategory: AgentDecisionCategory;
  evidenceItems: string[];
  expectedAmount?: number;
  overchargeAmount?: number;
  expectedDays?: number;
  billedDays?: number;
  disputeReason?: string;
  playbookUsed?: DisputeType;
  humanReviewRequired: boolean;
  reasoning: string;
  createdAt: string;
}

export interface ConfidenceProfile {
  containerMatch: ConfidenceLevel;
  invoiceExtraction: ConfidenceLevel;
  rateSource: ConfidenceLevel;
  eventTimeline: ConfidenceLevel;
  freeTimeRule: ConfidenceLevel;
  customerResponsibility: ConfidenceLevel;
  overall: number; // 0-100
}

// ─── Dispute Models ─────────────────────────────────────────────────

export interface Dispute {
  id: string;
  disputeRef: string;
  invoiceLineItemId: string;
  invoiceId: string;
  invoiceNumber: string;
  carrier: string;
  containerNumber: string;
  shipmentRef: string;
  disputeType: DisputeType;
  status: DisputeStatus;
  autonomyLevel: AutonomyLevel;
  amountChallenged: number;
  amountRecovered: number;
  currency: string;
  evidencePack: EvidenceItem[];
  communications: DisputeMessage[];
  followUpDate?: string;
  resolutionDate?: string;
  auditTrail: AuditEntry[];
  confidenceScore: number;
  confidenceProfile: ConfidenceProfile;
  reasoning: string;
  draftMessage?: string;
  carrierReply?: CarrierReply;
  createdAt: string;
  updatedAt: string;
}

export interface EvidenceItem {
  type: string;
  label: string;
  documentUrl?: string;
  content?: string;
}

export interface DisputeMessage {
  id: string;
  direction: "outbound" | "inbound";
  channel: string; // email, portal, etc.
  subject: string;
  body: string;
  timestamp: string;
  attachments: string[];
  gmailMessageId?: string;
  outlookMessageId?: string;
}

export type CarrierReplyVerdict =
  | "accepted"
  | "rejected"
  | "partial"
  | "info_requested"
  | "not_a_reply";

export interface CarrierReply {
  receivedAt: string;
  subject: string;
  body: string;
  verdict: CarrierReplyVerdict;
  summary: string;
}

export interface AuditEntry {
  timestamp: string;
  action: string;
  detail: string;
  actor: "agent" | "human";
  confidenceAtTime?: number;
}

// ─── Policy Models ──────────────────────────────────────────────────

export interface DisputePolicy {
  id: string;
  orgId: string;
  autoSendThresholdAmount: number;
  autoSendMinConfidence: number;
  autoSendCurrency: string;
  requiredEvidenceTypes: string[];
  excludedCarriers: string[];
  excludedCustomers: string[];
  maxAutoDisputeLevel: AutonomyLevel;
  followUpDays: number;
  escalationAmountThreshold: number;
  legalEscalationBlocked: true; // Always true
  createdAt: string;
  updatedAt: string;
}

// ─── Report Models ──────────────────────────────────────────────────

export interface DailyReport {
  id: string;
  date: string;
  invoicesReviewed: number;
  chargesChallenged: number;
  disputesSent: number;
  disputesDraftedForApproval: number;
  invoicesOnHold: number;
  creditNotesReceived: number;
  autoCleared: number;
  moneyProtected: {
    overchargesChallenged: number;
    creditNotesRecovered: number;
    duplicateFeesBlocked: number;
    missedRebillsFound: number;
    highRiskBlocked: number;
    currency: string;
  };
  needsReview: ReviewItem[];
  createdAt: string;
}

export interface ReviewItem {
  id: string;
  carrier: string;
  chargeType: string;
  amount: number;
  currency: string;
  reason: string;
  invoiceId: string;
  lineItemId: string;
}

// ─── User Models ────────────────────────────────────────────────────

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  orgId: string;
  role: "admin" | "ap_manager" | "ap_clerk" | "ops_manager" | "viewer";
  createdAt: string;
}

// ─── Email Connection Models ─────────────────────────────────────────

export interface EmailConnection {
  provider: "gmail" | "outlook";
  email: string;
  accessToken: string;
  refreshToken: string;
  accountId?: string;
  expiresAt: number;
  connectedAt: string;
  lastSyncAt: string | null;
}
