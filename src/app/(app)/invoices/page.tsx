"use client";

import { useState, useEffect } from "react";
import { getInvoices, fightThisFee } from "@/lib/firestore";
import type { CarrierInvoice } from "@/types";
import UploadModal from "@/components/shared/UploadModal";

function formatCurrency(amount: number, currency: string) {
  const sym = currency === "GBP" ? "£" : currency === "USD" ? "$" : currency;
  return `${sym}${amount.toLocaleString()}`;
}

const statusBadge: Record<string, string> = {
  audited: "badge-hold", disputed: "badge-dispute",
  approved: "badge-approve", paid: "badge-approve", extracted: "badge-drafted",
};

const verdictBadge: Record<string, string> = {
  approve: "badge-approve", dispute: "badge-dispute",
  hold: "badge-hold", rebill: "badge-escalate", escalate: "badge-escalate",
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<CarrierInvoice[]>([]);
  const [showUpload, setShowUpload] = useState(false);
  const [fighting, setFighting] = useState<string | null>(null);
  const [fightResult, setFightResult] = useState<{ id: string; reasoning: string; confidence: number } | null>(null);

  useEffect(() => { getInvoices().then(setInvoices); }, []);

  const handleFight = async (invoiceId: string, lineItemId: string) => {
    setFighting(lineItemId);
    setFightResult(null);
    try {
      const result = await fightThisFee(invoiceId, lineItemId);
      setFightResult({ id: result.disputeId, reasoning: result.reasoning, confidence: result.confidence });
    } catch (err) {
      console.error("Fight failed:", err);
    } finally {
      setFighting(null);
    }
  };

  return (
    <div>
      <UploadModal
        isOpen={showUpload}
        onClose={() => setShowUpload(false)}
        onSuccess={() => {
          setShowUpload(false);
          getInvoices().then(setInvoices);
        }}
      />

      {/* Fight Result Toast */}
      {fightResult && (
        <div
          style={{
            position: "fixed", top: 20, right: 20, zIndex: 1100,
            background: "var(--bg-surface)", border: "1px solid var(--border-brand)",
            borderRadius: "var(--radius-lg)", padding: "var(--space-lg)",
            maxWidth: 400, boxShadow: "var(--shadow-lg)",
            animation: "fadeInUp 300ms cubic-bezier(0.16,1,0.3,1)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--space-sm)" }}>
            <span style={{ fontWeight: 700, color: "var(--text-primary)" }}>⚔️ Dispute Drafted</span>
            <button onClick={() => setFightResult(null)} style={{ background: "none", border: "none", color: "var(--text-tertiary)", cursor: "pointer" }}>✕</button>
          </div>
          <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            {fightResult.reasoning}
          </div>
          {fightResult.confidence > 0 && (
            <div style={{ fontSize: "0.78rem", color: "var(--text-brand)", marginTop: "var(--space-sm)" }}>
              Confidence: {fightResult.confidence}%
            </div>
          )}
        </div>
      )}

      <div className="page-header animate-in">
        <div className="page-header-row">
          <div>
            <h1 className="page-title">Carrier Invoices</h1>
            <p className="page-subtitle">
              {invoices.length} invoices processed — audit results and charge-level breakdown
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowUpload(true)}>Upload Invoice</button>
        </div>
      </div>

      <div className="table-container animate-in animate-in-delay-1">
        <table>
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Carrier</th>
              <th>Date</th>
              <th>Total</th>
              <th>Lines</th>
              <th>Status</th>
              <th>Extraction</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="mono" style={{ color: "var(--text-primary)", fontWeight: 600 }}>{inv.invoiceNumber}</td>
                <td>{inv.carrier}</td>
                <td className="mono">{inv.invoiceDate}</td>
                <td className="amount">{formatCurrency(inv.totalAmount, inv.currency)}</td>
                <td>{inv.lineItems.length}</td>
                <td><span className={`badge ${statusBadge[inv.status] || "badge-drafted"}`}>{inv.status}</span></td>
                <td>
                  <div className={`confidence-circle ${inv.extractionConfidence >= 90 ? "high" : inv.extractionConfidence >= 70 ? "medium" : "low"}`}
                    style={{ width: 36, height: 36, fontSize: "0.72rem" }}>
                    {inv.extractionConfidence}%
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Line Item Details */}
      {invoices.map((inv) => (
        <div key={inv.id} className="card section-gap animate-in animate-in-delay-2" style={{ marginTop: "var(--space-xl)" }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">{inv.invoiceNumber} — {inv.carrier}</h2>
              <div className="card-subtitle">{inv.lineItems.length} charge lines</div>
            </div>
          </div>

          {inv.lineItems.map((li) => (
            <div key={li.id} style={{ display: "flex", gap: "var(--space-lg)", padding: "var(--space-md)", borderBottom: "1px solid var(--border-subtle)", alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)", marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "0.82rem", color: "var(--text-primary)" }}>
                    {li.chargeType.replace(/_/g, " ")}
                  </span>
                  {li.auditResult && (
                    <span className={`badge ${verdictBadge[li.auditResult.verdict]}`}>{li.auditResult.verdict}</span>
                  )}
                </div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem", color: "var(--text-tertiary)" }}>
                  {li.description}
                </div>
                {li.containerNumber && (
                  <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: 4 }}>
                    Container: {li.containerNumber}
                    {li.billedDays != null && ` · ${li.billedDays} days billed`}
                    {li.auditResult?.expectedDays != null && ` · ${li.auditResult.expectedDays} days expected`}
                  </div>
                )}
                {li.auditResult?.reasoning && (
                  <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", marginTop: "var(--space-sm)", lineHeight: 1.5, maxWidth: 600 }}>
                    {li.auditResult.reasoning}
                  </div>
                )}
              </div>

              <div style={{ textAlign: "right", flexShrink: 0 }}>
                <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>{formatCurrency(li.amount, li.currency)}</div>
                {li.auditResult?.overchargeAmount != null && li.auditResult.overchargeAmount > 0 && (
                  <div style={{ color: "var(--text-danger)", fontSize: "0.82rem", fontWeight: 600 }}>
                    Overcharge: {formatCurrency(li.auditResult.overchargeAmount, li.currency)}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flexShrink: 0 }}>
                {li.auditResult && (
                  <div className={`confidence-circle ${li.auditResult.confidenceScore >= 90 ? "high" : li.auditResult.confidenceScore >= 70 ? "medium" : "low"}`}>
                    {li.auditResult.confidenceScore}%
                  </div>
                )}
                {li.auditResult?.verdict === "dispute" && (
                  <button
                    className="btn btn-fight"
                    style={{ fontSize: "0.72rem", padding: "4px 12px", opacity: fighting === li.id ? 0.5 : 1 }}
                    disabled={fighting === li.id}
                    onClick={() => handleFight(inv.id, li.id)}
                  >
                    {fighting === li.id ? "⏳" : "⚔️"} Fight
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
