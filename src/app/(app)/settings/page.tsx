"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getPolicy,
  savePolicy,
  getEmailConnections,
  disconnectEmailProvider,
  type EmailConnectionStatus,
} from "@/lib/firestore";
import type { DisputePolicy } from "@/types";

const FUNCTIONS_BASE =
  process.env.NEXT_PUBLIC_FUNCTIONS_BASE_URL ||
  "https://us-central1-freight11.cloudfunctions.net";

export default function SettingsPage() {
  const [policy, setPolicy] = useState<DisputePolicy | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Email connections state
  const [emailConnections, setEmailConnections] = useState<EmailConnectionStatus[]>([]);
  const [emailLoading, setEmailLoading] = useState(true);
  const [disconnecting, setDisconnecting] = useState<"gmail" | "outlook" | null>(null);

  const loadEmailConnections = useCallback(async () => {
    setEmailLoading(true);
    const connections = await getEmailConnections();
    setEmailConnections(connections);
    setEmailLoading(false);
  }, []);

  useEffect(() => {
    getPolicy().then(setPolicy);
    loadEmailConnections();

    // Handle OAuth redirect back from Functions
    const params = new URLSearchParams(window.location.search);
    if (params.get("email_connected")) {
      loadEmailConnections();
      // Clean up URL params without reloading
      window.history.replaceState({}, "", "/settings");
    }
  }, [loadEmailConnections]);

  const handleSave = async () => {
    if (!policy) return;
    setSaving(true);
    setSaved(false);
    try {
      await savePolicy(policy);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleConnect = (provider: "gmail" | "outlook") => {
    const endpoint =
      provider === "gmail" ? "gmailOAuthInitHttp" : "outlookOAuthInitHttp";
    window.location.href = `${FUNCTIONS_BASE}/${endpoint}?orgId=default`;
  };

  const handleDisconnect = async (provider: "gmail" | "outlook") => {
    setDisconnecting(provider);
    try {
      await disconnectEmailProvider(provider);
      await loadEmailConnections();
    } catch (err) {
      console.error(`Failed to disconnect ${provider}:`, err);
    } finally {
      setDisconnecting(null);
    }
  };

  const getConnection = (provider: "gmail" | "outlook") =>
    emailConnections.find((c) => c.provider === provider);

  if (!policy)
    return (
      <div style={{ padding: "var(--space-2xl)", color: "var(--text-tertiary)" }}>
        Loading policy...
      </div>
    );

  return (
    <div>
      <div className="page-header animate-in">
        <h1 className="page-title">Dispute Policy Configuration</h1>
        <p className="page-subtitle">
          Define when the agent can act autonomously and when it needs human approval
        </p>
      </div>

      {saved && (
        <div
          style={{
            position: "fixed",
            top: 20,
            right: 20,
            zIndex: 1100,
            background: "rgba(16,185,129,0.15)",
            border: "1px solid rgba(16,185,129,0.3)",
            borderRadius: "var(--radius-lg)",
            padding: "var(--space-md) var(--space-lg)",
            color: "var(--text-success)",
            fontWeight: 600,
            fontSize: "0.85rem",
            animation: "fadeInUp 300ms cubic-bezier(0.16,1,0.3,1)",
          }}
        >
          ✓ Policy saved successfully
        </div>
      )}

      {/* ── Email Integrations ─────────────────────────────────────── */}
      <div className="animate-in animate-in-delay-1" style={{ marginBottom: "var(--space-2xl)" }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Email Integrations</h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-tertiary)", marginTop: 2 }}>
              Connect your mailbox so the agent can automatically detect carrier replies and
              update dispute statuses in real time.
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-md)" }}>
            {(["gmail", "outlook"] as const).map((provider) => {
              const conn = getConnection(provider);
              const isConnected = !!conn;
              const label = provider === "gmail" ? "Gmail" : "Outlook / Microsoft 365";
              const icon = provider === "gmail" ? "✉" : "📧";

              return (
                <div
                  key={provider}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "var(--space-md) var(--space-lg)",
                    background: "var(--bg-elevated)",
                    borderRadius: "var(--radius-md)",
                    border: isConnected
                      ? "1px solid rgba(16,185,129,0.35)"
                      : "1px solid var(--border-default)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-md)" }}>
                    <span style={{ fontSize: "1.25rem" }}>{icon}</span>
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: "0.9rem",
                          color: "var(--text-primary)",
                        }}
                      >
                        {label}
                      </div>
                      <div style={{ fontSize: "0.78rem", color: isConnected ? "var(--text-success)" : "var(--text-tertiary)", marginTop: 2 }}>
                        {emailLoading
                          ? "Checking…"
                          : isConnected
                          ? `Connected as ${conn.email}`
                          : "Not connected"}
                      </div>
                    </div>
                  </div>

                  {isConnected ? (
                    <button
                      onClick={() => handleDisconnect(provider)}
                      disabled={disconnecting === provider}
                      style={{
                        background: "rgba(239,68,68,0.1)",
                        border: "1px solid rgba(239,68,68,0.3)",
                        borderRadius: "var(--radius-md)",
                        padding: "var(--space-xs) var(--space-md)",
                        color: "var(--text-error, #ef4444)",
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        cursor: disconnecting === provider ? "not-allowed" : "pointer",
                        opacity: disconnecting === provider ? 0.5 : 1,
                      }}
                    >
                      {disconnecting === provider ? "Disconnecting…" : "Disconnect"}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleConnect(provider)}
                      className="btn btn-primary"
                      style={{ fontSize: "0.82rem", padding: "var(--space-xs) var(--space-md)" }}
                    >
                      Connect
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div
            style={{
              marginTop: "var(--space-lg)",
              padding: "var(--space-md)",
              background: "rgba(99,102,241,0.07)",
              borderRadius: "var(--radius-md)",
              border: "1px solid rgba(99,102,241,0.15)",
              fontSize: "0.78rem",
              color: "var(--text-tertiary)",
              lineHeight: 1.6,
            }}
          >
            The agent syncs your inbox every 15 minutes. When a carrier replies to a dispute
            email, Gemini classifies the verdict (accepted / rejected / partial / info requested)
            and automatically updates the dispute status — no manual triage needed.
          </div>
        </div>
      </div>

      {/* ── Dispute Policy ─────────────────────────────────────────── */}
      <div className="grid-2 animate-in animate-in-delay-2">
        {/* Autonomous Sending Rules */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Autonomous Dispute Rules</h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Auto-send amount threshold
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}>
                <input
                  type="number"
                  value={policy.autoSendThresholdAmount}
                  onChange={(e) =>
                    setPolicy({ ...policy, autoSendThresholdAmount: Number(e.target.value) })
                  }
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-sm) var(--space-md)",
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.9rem",
                    width: 140,
                  }}
                />
                <span style={{ color: "var(--text-tertiary)", fontSize: "0.85rem" }}>
                  {policy.autoSendCurrency}
                </span>
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", marginTop: 4 }}>
                Disputes below this amount can be sent without human approval
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Minimum confidence for auto-send
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}>
                <input
                  type="number"
                  value={policy.autoSendMinConfidence}
                  min={0}
                  max={100}
                  onChange={(e) =>
                    setPolicy({ ...policy, autoSendMinConfidence: Number(e.target.value) })
                  }
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-sm) var(--space-md)",
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.9rem",
                    width: 100,
                  }}
                />
                <span style={{ color: "var(--text-tertiary)", fontSize: "0.85rem" }}>%</span>
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Follow-up interval
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}>
                <input
                  type="number"
                  value={policy.followUpDays}
                  onChange={(e) =>
                    setPolicy({ ...policy, followUpDays: Number(e.target.value) })
                  }
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-sm) var(--space-md)",
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.9rem",
                    width: 100,
                  }}
                />
                <span style={{ color: "var(--text-tertiary)", fontSize: "0.85rem" }}>
                  business days
                </span>
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Max autonomy level
              </label>
              <select
                value={policy.maxAutoDisputeLevel}
                onChange={(e) =>
                  setPolicy({ ...policy, maxAutoDisputeLevel: e.target.value as any })
                }
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-md)",
                  padding: "var(--space-sm) var(--space-md)",
                  color: "var(--text-primary)",
                  fontSize: "0.85rem",
                  width: "100%",
                }}
              >
                <option value="draft_only">Level 1 — Draft only (never auto-send)</option>
                <option value="send_within_policy">Level 2 — Send within policy</option>
                <option value="negotiate">Level 3 — Negotiate with carrier</option>
              </select>
            </div>
          </div>
        </div>

        {/* Safety Rules */}
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Safety Guardrails</h2>
          </div>
          <div className="agent-message" style={{ marginBottom: "var(--space-lg)", fontSize: "0.8rem" }}>
{`The agent will NEVER auto-send if:
  • It involves legal escalation
  • It accuses fraud
  • It threatens regulator action
  • It affects a strategic carrier contract

These rules cannot be overridden.`}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-lg)" }}>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Excluded carriers (strategic accounts)
              </label>
              <input
                type="text"
                placeholder="e.g. CMA CGM, Evergreen"
                value={policy.excludedCarriers.join(", ")}
                onChange={(e) =>
                  setPolicy({
                    ...policy,
                    excludedCarriers: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                style={{
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  borderRadius: "var(--radius-md)",
                  padding: "var(--space-sm) var(--space-md)",
                  color: "var(--text-primary)",
                  fontSize: "0.85rem",
                  width: "100%",
                }}
              />
              <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", marginTop: 4 }}>
                Disputes for these carriers always require human approval
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Escalation amount threshold
              </label>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-sm)" }}>
                <input
                  type="number"
                  value={policy.escalationAmountThreshold}
                  onChange={(e) =>
                    setPolicy({ ...policy, escalationAmountThreshold: Number(e.target.value) })
                  }
                  style={{
                    background: "var(--bg-elevated)",
                    border: "1px solid var(--border-default)",
                    borderRadius: "var(--radius-md)",
                    padding: "var(--space-sm) var(--space-md)",
                    color: "var(--text-primary)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.9rem",
                    width: 140,
                  }}
                />
                <span style={{ color: "var(--text-tertiary)", fontSize: "0.85rem" }}>
                  {policy.autoSendCurrency}
                </span>
              </div>
            </div>

            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                  marginBottom: 6,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Required evidence for auto-send
              </label>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {[
                  "Carrier invoice",
                  "Container event data",
                  "Free-time agreement",
                  "Rate / contract source",
                ].map((e) => (
                  <label
                    key={e}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--space-sm)",
                      fontSize: "0.85rem",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <input
                      type="checkbox"
                      defaultChecked
                      style={{ accentColor: "var(--brand-primary)" }}
                    />
                    {e}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving}
            style={{ marginTop: "var(--space-xl)", width: "100%", opacity: saving ? 0.5 : 1 }}
          >
            {saving ? "Saving..." : saved ? "✓ Saved" : "Save Policy"}
          </button>
        </div>
      </div>
    </div>
  );
}
