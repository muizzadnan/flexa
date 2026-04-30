"use client";

import { useState, useEffect } from "react";
import { getDisputes, approveDispute, rejectDispute } from "@/lib/firestore";
import type { Dispute, ConfidenceLevel } from "@/types";

function formatCurrency(amount: number, currency: string) {
  const sym = currency === "GBP" ? "£" : currency === "USD" ? "$" : currency;
  return `${sym}${amount.toLocaleString()}`;
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const statusBadge: Record<string, string> = {
  drafted: "badge-drafted", pending_approval: "badge-pending",
  sent: "badge-sent", carrier_responded: "badge-hold",
  resolved: "badge-resolved", rejected: "badge-dispute",
  escalated: "badge-escalate", credit_received: "badge-approve",
};

function ConfidenceBreakdown({ profile }: { profile: Record<string, ConfidenceLevel | number> }) {
  const fields = [
    { key: "containerMatch", label: "Container match" },
    { key: "invoiceExtraction", label: "Invoice extraction" },
    { key: "rateSource", label: "Rate source" },
    { key: "eventTimeline", label: "Event timeline" },
    { key: "freeTimeRule", label: "Free-time rule" },
    { key: "customerResponsibility", label: "Customer responsibility" },
  ];
  return (
    <div className="confidence-bar-container">
      {fields.map((f) => {
        const val = profile[f.key] as ConfidenceLevel;
        return (
          <div className="confidence-row" key={f.key}>
            <span className="confidence-label">{f.label}</span>
            <div className="confidence-track"><div className={`confidence-fill ${val}`} /></div>
            <span className={`confidence-level ${val}`}>{val}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function DisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [acting, setActing] = useState<string | null>(null);

  useEffect(() => { getDisputes().then(setDisputes); }, []);

  const handleApprove = async (id: string) => {
    setActing(id);
    try {
      await approveDispute(id);
      setDisputes((prev) => prev.map((d) => d.id === id ? { ...d, status: "sent" as const, autonomyLevel: "send_within_policy" as const } : d));
    } catch (err) { console.error(err); }
    finally { setActing(null); }
  };

  const handleReject = async (id: string) => {
    setActing(id);
    try {
      await rejectDispute(id);
      setDisputes((prev) => prev.map((d) => d.id === id ? { ...d, status: "rejected" as const } : d));
    } catch (err) { console.error(err); }
    finally { setActing(null); }
  };

  const totalChallenged = disputes.reduce((s, d) => s + d.amountChallenged, 0);

  return (
    <div>
      <div className="page-header animate-in">
        <div className="page-header-row">
          <div>
            <h1 className="page-title">Dispute Management</h1>
            <p className="page-subtitle">{disputes.length} active disputes — {formatCurrency(totalChallenged, "USD")} total challenged</p>
          </div>
        </div>
      </div>

      {disputes.map((d, i) => (
        <div key={d.id} className={`card section-gap animate-in animate-in-delay-${i + 1}`}>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "var(--space-lg)" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)", marginBottom: 4 }}>
                <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700, fontSize: "1rem", color: "var(--text-primary)" }}>{d.disputeRef}</span>
                <span className={`badge ${statusBadge[d.status]}`}>{d.status.replace(/_/g, " ")}</span>
                <span className="badge" style={{ background: "rgba(99,102,241,0.1)", color: "var(--text-brand)" }}>{d.autonomyLevel.replace(/_/g, " ")}</span>
              </div>
              <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                {d.carrier} · {d.invoiceNumber} · Container {d.containerNumber} · Shipment {d.shipmentRef}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "var(--text-danger)" }}>{formatCurrency(d.amountChallenged, d.currency)}</div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-tertiary)" }}>challenged</div>
            </div>
          </div>

          <div className="grid-2" style={{ gap: "var(--space-xl)" }}>
            {/* Left */}
            <div>
              <div style={{ background: "var(--bg-elevated)", borderRadius: "var(--radius-md)", padding: "var(--space-md)", marginBottom: "var(--space-lg)", border: "1px solid var(--border-subtle)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-sm)" }}>
                  <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>
                    Decision: {d.status === "pending_approval" ? "Human approval required" : d.status === "sent" ? "Auto-dispute sent" : d.status.replace(/_/g, " ")}
                  </span>
                  <div className={`confidence-circle ${d.confidenceScore >= 90 ? "high" : d.confidenceScore >= 70 ? "medium" : "low"}`}>{d.confidenceScore}%</div>
                </div>
                <ConfidenceBreakdown profile={d.confidenceProfile as unknown as Record<string, ConfidenceLevel | number>} />
              </div>
              <div style={{ marginBottom: "var(--space-lg)" }}>
                <div style={{ fontWeight: 600, fontSize: "0.85rem", marginBottom: "var(--space-sm)" }}>Agent Reasoning</div>
                <div className="agent-message" style={{ fontSize: "0.8rem" }}>{d.reasoning}</div>
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.85rem", marginBottom: "var(--space-sm)" }}>Evidence Pack</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {d.evidencePack.map((e, j) => (
                    <div key={j} style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ color: "var(--text-success)" }}>✓</span> {e.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right */}
            <div>
              <div style={{ fontWeight: 600, fontSize: "0.85rem", marginBottom: "var(--space-md)" }}>Audit Trail</div>
              <div className="audit-trail">
                {d.auditTrail.map((entry, j) => (
                  <div className="audit-entry" key={j}>
                    <div className={`audit-dot ${entry.actor}`} />
                    <div className="audit-action">{entry.action}</div>
                    <div className="audit-detail">{entry.detail}</div>
                    <div className="audit-time">{timeAgo(entry.timestamp)}</div>
                  </div>
                ))}
              </div>

              {d.status === "pending_approval" && (
                <div style={{ marginTop: "var(--space-xl)", display: "flex", gap: "var(--space-sm)" }}>
                  <button className="btn btn-success" onClick={() => handleApprove(d.id)} disabled={acting === d.id} style={{ opacity: acting === d.id ? 0.5 : 1 }}>
                    {acting === d.id ? "Sending..." : "✓ Approve & Send"}
                  </button>
                  <button className="btn btn-ghost">Edit Draft</button>
                  <button className="btn btn-danger" onClick={() => handleReject(d.id)} disabled={acting === d.id}>✕ Reject</button>
                </div>
              )}
              {d.status === "sent" && d.followUpDate && (
                <div style={{ marginTop: "var(--space-xl)", padding: "var(--space-md)", background: "var(--bg-elevated)", borderRadius: "var(--radius-md)", fontSize: "0.82rem", color: "var(--text-secondary)", border: "1px solid var(--border-subtle)" }}>
                  <strong>Next step:</strong> I will follow up on {d.followUpDate} if there is no carrier response.
                </div>
              )}
            </div>
          </div>

          {d.status === "pending_approval" && d.draftMessage && (
            <div style={{ marginTop: "var(--space-xl)" }}>
              <div style={{ fontWeight: 600, fontSize: "0.85rem", marginBottom: "var(--space-sm)" }}>Draft Dispute Message</div>
              <div className="agent-message">{d.draftMessage}</div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
