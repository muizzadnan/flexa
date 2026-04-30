/**
 * Firestore Service Layer
 *
 * All reads go through here with a timeout + mock fallback.
 * If Firestore is unreachable or empty, mock data loads instantly.
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { httpsCallable } from "firebase/functions";
import { db, storage, functions, isFirebaseConfigured } from "./firebase";
import {
  mockDailyReport,
  mockInvoices,
  mockDisputes,
  mockPolicy,
  mockActivity,
} from "./mock-data";
import type {
  DailyReport,
  CarrierInvoice,
  Dispute,
  DisputePolicy,
} from "@/types";
import type { ActivityItem } from "./mock-data";

/**
 * Race a promise against a timeout. Returns fallback if the promise
 * takes too long (e.g. Firestore offline / no database created yet).
 */
function withTimeout<T>(promise: Promise<T>, fallback: T, ms = 4000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

// ─── Daily Report ───────────────────────────────────────────────

export async function getDailyReport(): Promise<DailyReport> {
  if (!isFirebaseConfigured()) return mockDailyReport;

  return withTimeout(
    (async () => {
      try {
        const q = query(collection(db!, "dailyReports"), limit(1));
        const snap = await getDocs(q);
        if (snap.empty) return mockDailyReport;
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as DailyReport;
      } catch {
        return mockDailyReport;
      }
    })(),
    mockDailyReport
  );
}

// ─── Invoices ───────────────────────────────────────────────────

export async function getInvoices(): Promise<CarrierInvoice[]> {
  if (!isFirebaseConfigured()) return mockInvoices;

  return withTimeout(
    (async () => {
      try {
        const q = query(collection(db!, "invoices"), limit(50));
        const snap = await getDocs(q);
        if (snap.empty) return mockInvoices;
        return snap.docs.map((d) => ({ id: d.id, ...d.data() } as CarrierInvoice));
      } catch {
        return mockInvoices;
      }
    })(),
    mockInvoices
  );
}

export async function getInvoice(id: string): Promise<CarrierInvoice | null> {
  const fallback = mockInvoices.find((inv) => inv.id === id) || null;
  if (!isFirebaseConfigured()) return fallback;

  return withTimeout(
    (async () => {
      try {
        const snap = await getDoc(doc(db!, "invoices", id));
        if (!snap.exists()) return fallback;
        return { id: snap.id, ...snap.data() } as CarrierInvoice;
      } catch {
        return fallback;
      }
    })(),
    fallback
  );
}

export async function uploadInvoice(
  file: File,
  metadata: { carrier?: string; notes?: string }
): Promise<string> {
  if (!isFirebaseConfigured()) {
    await new Promise((r) => setTimeout(r, 1500));
    return "mock-invoice-id";
  }

  const storageRef = ref(storage!, `invoices/default/${Date.now()}_${file.name}`);
  await uploadBytes(storageRef, file);
  const downloadUrl = await getDownloadURL(storageRef);

  const docRef = await addDoc(collection(db!, "invoices"), {
    invoiceNumber: "",
    carrier: metadata.carrier || "",
    rawDocumentUrl: downloadUrl,
    fileName: file.name,
    status: "uploaded",
    totalAmount: 0,
    currency: "GBP",
    lineItems: [],
    complianceFlags: {
      fmcTimely: null,
      requiredFieldsPresent: false,
      noDualBilling: null,
      invoiceContainsDispInfo: false,
    },
    notes: metadata.notes || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

// ─── Disputes ───────────────────────────────────────────────────

export async function getDisputes(): Promise<Dispute[]> {
  if (!isFirebaseConfigured()) return mockDisputes;

  return withTimeout(
    (async () => {
      try {
        const q = query(collection(db!, "disputes"), limit(50));
        const snap = await getDocs(q);
        if (snap.empty) return mockDisputes;
        return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Dispute));
      } catch {
        return mockDisputes;
      }
    })(),
    mockDisputes
  );
}

export async function approveDispute(disputeId: string): Promise<void> {
  if (!isFirebaseConfigured()) {
    await new Promise((r) => setTimeout(r, 1000));
    return;
  }

  if (functions) {
    const callable = httpsCallable(functions, "approveDispute");
    await callable({ disputeId });
  } else {
    await updateDoc(doc(db!, "disputes", disputeId), {
      status: "sent",
      autonomyLevel: "send_within_policy",
      updatedAt: serverTimestamp(),
      sentAt: serverTimestamp(),
    });
  }
}

export async function rejectDispute(disputeId: string): Promise<void> {
  if (!isFirebaseConfigured()) {
    await new Promise((r) => setTimeout(r, 500));
    return;
  }

  await updateDoc(doc(db!, "disputes", disputeId), {
    status: "rejected",
    updatedAt: serverTimestamp(),
  });
}

// ─── Fight This Fee ─────────────────────────────────────────────

export async function fightThisFee(
  invoiceId: string,
  lineItemId: string
): Promise<{ disputeId: string; reasoning: string; confidence: number }> {
  if (!isFirebaseConfigured()) {
    await new Promise((r) => setTimeout(r, 2000));
    return {
      disputeId: "mock-dispute-id",
      reasoning:
        "I found a potential overcharge. The carrier billed more days than supported by container events. I've drafted a dispute for your review.",
      confidence: 88,
    };
  }

  if (functions) {
    const callable = httpsCallable<
      { invoiceId: string; lineItemId: string },
      { disputeId: string; reasoning: string; confidenceScore: number }
    >(functions, "fightThisFee");
    const result = await callable({ invoiceId, lineItemId });
    return {
      disputeId: result.data.disputeId,
      reasoning: result.data.reasoning,
      confidence: result.data.confidenceScore,
    };
  }

  const docRef = await addDoc(collection(db!, "disputes"), {
    invoiceId,
    invoiceLineItemId: lineItemId,
    status: "drafted",
    autonomyLevel: "draft_only",
    triggeredBy: "fight_this_fee",
    createdAt: serverTimestamp(),
  });

  return {
    disputeId: docRef.id,
    reasoning: "Dispute drafted. Awaiting audit results from Cloud Function.",
    confidence: 0,
  };
}

// ─── Policy ─────────────────────────────────────────────────────

export async function getPolicy(): Promise<DisputePolicy> {
  if (!isFirebaseConfigured()) return mockPolicy;

  return withTimeout(
    (async () => {
      try {
        const snap = await getDoc(doc(db!, "policies", "default"));
        if (!snap.exists()) return mockPolicy;
        return { id: snap.id, ...snap.data() } as DisputePolicy;
      } catch {
        return mockPolicy;
      }
    })(),
    mockPolicy
  );
}

export async function savePolicy(
  policy: Partial<DisputePolicy>
): Promise<void> {
  if (!isFirebaseConfigured()) {
    await new Promise((r) => setTimeout(r, 800));
    return;
  }

  const policyRef = doc(db!, "policies", "default");
  await setDoc(policyRef, {
    ...policy,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

// ─── Activity ───────────────────────────────────────────────────

export async function getActivity(): Promise<ActivityItem[]> {
  return mockActivity;
}

// ─── Email Connections ───────────────────────────────────────────

export interface EmailConnectionStatus {
  provider: "gmail" | "outlook";
  email: string;
  connectedAt: string;
}

export async function getEmailConnections(orgId = "default"): Promise<EmailConnectionStatus[]> {
  if (!isFirebaseConfigured()) return [];

  try {
    const snap = await getDocs(collection(db!, "emailConnections", orgId, "accounts"));
    return snap.docs.map((d) => ({ ...d.data() } as EmailConnectionStatus));
  } catch {
    return [];
  }
}

export async function disconnectEmailProvider(
  provider: "gmail" | "outlook",
  orgId = "default"
): Promise<void> {
  if (!isFirebaseConfigured()) return;
  await deleteDoc(doc(db!, "emailConnections", orgId, "accounts", provider));
}
