"use client";

import { useState, useEffect } from "react";
import { getDisputes } from "@/lib/firestore";
import type { Dispute } from "@/types";
import UploadModal from "@/components/shared/UploadModal";
import { useAuth } from "@/lib/auth-context";

function fmt(n: number) {
  return `$${n.toLocaleString()}`;
}

const MOCK_METRICS = {
  savedThisMonth: 14230,
  currency: "£",
  openDisputes: 12,
  pendingApproval: 3,
  wonRate: 94,
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [showUpload, setShowUpload] = useState(false);

  const firstName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "there";
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  useEffect(() => {
    getDisputes().then(setDisputes);
  }, []);

  const pending  = disputes.filter((d) => d.status === "drafted" || d.status === "pending_approval");
  const recent   = disputes.filter((d) => d.status !== "drafted" && d.status !== "pending_approval").slice(0, 5);

  const statusLabel: Record<string, string> = {
    sent:          "Sent",
    approved:      "Approved",
    credit_received: "Won",
    rejected:      "Rejected",
    escalated:     "Escalated",
    pending_approval: "Awaiting approval",
    drafted:       "Draft",
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      <UploadModal isOpen={showUpload} onClose={() => setShowUpload(false)} onSuccess={() => setShowUpload(false)} />

      {/* ── Header ── */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
        padding: "var(--space-xl) 0 var(--space-lg)",
        animation: "pageEnter 0.3s ease both",
      }}>
        <div>
          <h1 style={{ fontSize: "1.4rem", fontWeight: 700, letterSpacing: "-0.03em", color: "var(--text-primary)", marginBottom: 4 }}>
            Good morning, {firstName}
          </h1>
          <p style={{ fontSize: "0.84rem", color: "var(--text-tertiary)" }}>{today}</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowUpload(true)}
          style={{ marginTop: 4 }}
        >
          <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.5 9V2M3.5 5l3-3 3 3"/><path d="M1.5 10.5v1a.5.5 0 00.5.5h9a.5.5 0 00.5-.5v-1"/>
          </svg>
          Upload Invoice
        </button>
      </div>

      {/* ── 3 Metrics ── */}
      <div style={{
        display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12,
        marginBottom: 28,
        animation: "pageEnter 0.35s 0.06s ease both",
      }}>
        {[
          {
            label: "Saved this month",
            value: `${MOCK_METRICS.currency}${MOCK_METRICS.savedThisMonth.toLocaleString()}`,
            sub: `${MOCK_METRICS.wonRate}% dispute success rate`,
            highlight: true,
          },
          {
            label: "Open disputes",
            value: String(MOCK_METRICS.openDisputes),
            sub: "Active with carriers",
            highlight: false,
          },
          {
            label: "Need your approval",
            value: String(pending.length || MOCK_METRICS.pendingApproval),
            sub: "Review before sending",
            highlight: false,
          },
        ].map((m) => (
          <div key={m.label} style={{
            background: "#fff",
            border: `1px solid ${m.highlight ? "#d4d4d8" : "#ebebec"}`,
            borderRadius: 10,
            padding: "20px 22px",
          }}>
            <div style={{ fontSize: "0.72rem", color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
              {m.label}
            </div>
            <div style={{ fontSize: "1.85rem", fontWeight: 800, letterSpacing: "-0.04em", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>
              {m.value}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", marginTop: 8 }}>
              {m.sub}
            </div>
          </div>
        ))}
      </div>

      {/* ── Needs Approval ── */}
      <div style={{
        background: "#fff", border: "1px solid #ebebec", borderRadius: 10,
        marginBottom: 16, overflow: "hidden",
        animation: "pageEnter 0.35s 0.1s ease both",
      }}>
        <div style={{
          padding: "16px 20px", borderBottom: "1px solid #f4f4f5",
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <div>
            <div style={{ fontSize: "0.9rem", fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
              Needs your approval
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", marginTop: 2 }}>
              Disputes ready to send — review and approve
            </div>
          </div>
          {(pending.length > 0 || MOCK_METRICS.pendingApproval > 0) && (
            <span style={{
              fontSize: "0.7rem", fontWeight: 600, color: "var(--text-primary)",
              background: "#f4f4f5", border: "1px solid #e4e4e7",
              padding: "3px 9px", borderRadius: 9999,
            }}>
              {pending.length || MOCK_METRICS.pendingApproval} open
            </span>
          )}
        </div>

        {/* Rows */}
        {(pending.length > 0 ? pending : MOCK_PENDING).map((item, i) => (
          <div key={"id" in item ? item.id : i} style={{
            display: "flex", alignItems: "center",
            padding: "14px 20px",
            borderBottom: "1px solid #f9f9f9",
            gap: 16,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "0.84rem", fontWeight: 500, color: "var(--text-primary)", marginBottom: 2 }}>
                {"carrier" in item ? `${item.carrier} — ${"chargeType" in item ? (item as any).chargeType?.replace(/_/g, " ") : "Overcharge"}` : (item as any).label}
              </div>
              <div style={{ fontSize: "0.74rem", color: "var(--text-tertiary)" }}>
                {"invoiceRef" in item ? `Invoice ${item.invoiceRef}` : (item as any).sub}
              </div>
            </div>
            <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
              {"amount" in item && "currency" in item
                ? `${item.currency === "GBP" ? "£" : "$"}${Number(item.amount).toLocaleString()}`
                : (item as any).amount}
            </div>
            <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              <button style={{
                padding: "5px 14px", borderRadius: 5, border: "none",
                background: "var(--text-primary)", color: "#fff",
                fontSize: "0.75rem", fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
              }}>
                Approve
              </button>
              <button style={{
                padding: "5px 14px", borderRadius: 5, border: "1px solid #e4e4e7",
                background: "#fff", color: "var(--text-secondary)",
                fontSize: "0.75rem", fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
              }}>
                Reject
              </button>
            </div>
          </div>
        ))}

        {pending.length === 0 && MOCK_PENDING.length === 0 && (
          <div style={{ padding: "32px 20px", textAlign: "center", color: "var(--text-tertiary)", fontSize: "0.82rem" }}>
            Nothing pending — all caught up.
          </div>
        )}
      </div>

      {/* ── Recent Disputes ── */}
      <div style={{
        background: "#fff", border: "1px solid #ebebec", borderRadius: 10, overflow: "hidden",
        animation: "pageEnter 0.35s 0.14s ease both",
      }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #f4f4f5", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: "0.9rem", fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text-primary)" }}>
            Recent disputes
          </div>
          <a href="/disputes" style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", textDecoration: "none" }}>View all →</a>
        </div>

        {(recent.length > 0 ? recent : MOCK_RECENT).map((d, i) => {
          const status = "status" in d ? d.status : (d as any).status;
          const won = status === "credit_received" || status === "approved";
          const rejected = status === "rejected";
          return (
            <div key={"id" in d ? d.id : i} style={{
              display: "flex", alignItems: "center",
              padding: "13px 20px", gap: 16,
              borderBottom: "1px solid #f9f9f9",
            }}>
              {/* status dot */}
              <div style={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, background: won ? "#22c55e" : rejected ? "#d4d4d8" : "#a1a1aa" }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: "0.83rem", fontWeight: 500, color: "var(--text-primary)" }}>
                  {"carrier" in d ? `${d.carrier}` : (d as any).label}
                </div>
                <div style={{ fontSize: "0.72rem", color: "var(--text-tertiary)", marginTop: 1 }}>
                  {"sentAt" in d && d.sentAt ? `Sent ${new Date(String(d.sentAt)).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : (d as any).sent}
                </div>
              </div>
              <div style={{ fontSize: "0.84rem", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: "var(--text-primary)" }}>
                {"amount" in d ? `${(d as any).currency === "GBP" ? "£" : "$"}${Number(d.amount).toLocaleString()}` : (d as any).amount}
              </div>
              <div style={{
                fontSize: "0.68rem", fontWeight: 600,
                padding: "3px 9px", borderRadius: 9999,
                background: won ? "#f0fdf4" : rejected ? "#f9f9f9" : "#f4f4f5",
                color: won ? "#166534" : rejected ? "#a1a1aa" : "var(--text-secondary)",
                border: `1px solid ${won ? "#bbf7d0" : "#e4e4e7"}`,
                flexShrink: 0,
              }}>
                {"status" in d ? statusLabel[d.status] || d.status : (d as any).badge}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Mock data (shown when Firestore is empty) ─────────────────── */
const MOCK_PENDING = [
  { label: "Maersk — Detention charge",  sub: "Invoice MAERSK-2025-0341", amount: "$847",   id: "m1" },
  { label: "Hapag-Lloyd — Storage fee",  sub: "Invoice HL-2025-9812",     amount: "$1,200", id: "m2" },
  { label: "MSC — THC surcharge",        sub: "Invoice MSC-2025-0029",    amount: "$340",   id: "m3" },
];

const MOCK_RECENT = [
  { label: "Maersk Detention",   sent: "Sent 2 days ago",  amount: "$847",   status: "sent",           badge: "Awaiting reply", id: "r1" },
  { label: "Hapag Storage",      sent: "Sent 6 days ago",  amount: "$420",   status: "credit_received", badge: "Won",           id: "r2" },
  { label: "MSC Demurrage",      sent: "Sent 9 days ago",  amount: "$990",   status: "credit_received", badge: "Won",           id: "r3" },
  { label: "CMA CGM — THC",      sent: "Sent 12 days ago", amount: "$210",   status: "rejected",        badge: "Rejected",      id: "r4" },
  { label: "ONE — Port handling", sent: "Sent 14 days ago", amount: "$560",   status: "credit_received", badge: "Won",           id: "r5" },
];
