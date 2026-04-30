"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";

/* ── Scroll-reveal hook ───────────────────────────────────────── */
function useReveal(threshold = 0.12) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setShown(true); },
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, shown] as const;
}

function Reveal({
  children, delay = 0, from = "up",
}: {
  children: React.ReactNode; delay?: number; from?: "up" | "right";
}) {
  const [ref, shown] = useReveal();
  return (
    <div ref={ref} style={{
      opacity:   shown ? 1 : 0,
      transform: shown ? "none" : from === "right" ? "translateX(20px)" : "translateY(20px)",
      transition: `opacity 0.55s ${delay}s cubic-bezier(0.16,1,0.3,1), transform 0.55s ${delay}s cubic-bezier(0.16,1,0.3,1)`,
    }}>
      {children}
    </div>
  );
}

/* ── Agent demo animation ─────────────────────────────────────── */

const EVENTS = [
  { type: "scan",    text: "Reading invoice MAERSK-2025-8847…" },
  { type: "flag",    text: "Detention charge — 0 free days used. Unauthorized." },
  { type: "draft",   text: "Dispute letter drafted & sent to carrier." },
  { type: "credit",  text: "Credit confirmed: $1,200 recovered." },
];

function AgentDemo() {
  const [step, setStep] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [credited, setCredited] = useState(false);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;

    const advance = (s: number) => {
      if (s === 0) {
        setLog([]);
        setCredited(false);
        setStep(0);
        t = setTimeout(() => advance(1), 1400);
      } else if (s === 1) {
        setStep(1);
        setLog([EVENTS[0].text]);
        t = setTimeout(() => advance(2), 1800);
      } else if (s === 2) {
        setStep(2);
        setLog(prev => [...prev, EVENTS[1].text]);
        t = setTimeout(() => advance(3), 1800);
      } else if (s === 3) {
        setStep(3);
        setLog(prev => [...prev, EVENTS[2].text]);
        t = setTimeout(() => advance(4), 1800);
      } else {
        setStep(4);
        setCredited(true);
        setLog(prev => [...prev, EVENTS[3].text]);
        t = setTimeout(() => advance(0), 3200);
      }
    };

    advance(1);
    return () => clearTimeout(t);
  }, []);

  const charges = [
    { label: "Ocean Freight",    amount: "$2,340", flag: false },
    { label: "Detention (0 days)", amount: "$1,200", flag: true  },
    { label: "Documentation",   amount: "$125",   flag: false },
  ];

  return (
    <div style={{
      background: "#fff",
      border: "1px solid #e4e4e7",
      borderRadius: 16,
      overflow: "hidden",
      boxShadow: "0 12px 48px rgba(0,0,0,0.08)",
      width: "100%",
      maxWidth: 420,
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    }}>
      {/* card header */}
      <div style={{
        padding: "11px 16px",
        background: "#fafafa",
        borderBottom: "1px solid #f0f0f1",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <LogoMark size={18} />
          <span style={{ fontSize: "0.78rem", fontWeight: 700, letterSpacing: "-0.02em", color: "#111" }}>
            Flexa Agent
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <span style={{
            display: "inline-block", width: 6, height: 6, borderRadius: "50%",
            background: "#22c55e",
            boxShadow: "0 0 0 2px rgba(34,197,94,0.25)",
            animation: "livePulse 2s ease-in-out infinite",
          }} />
          <span style={{ fontSize: "0.68rem", color: "#888" }}>live</span>
        </div>
      </div>

      {/* invoice meta */}
      <div style={{ padding: "14px 16px", borderBottom: "1px solid #f0f0f1" }}>
        <div style={{ fontSize: "0.65rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#aaa", marginBottom: 6 }}>
          Invoice #MAERSK-2025-8847
        </div>
        <div style={{ fontSize: "0.78rem", color: "#555" }}>
          Global Trade Co. &nbsp;·&nbsp; Shanghai → Tilbury
        </div>
      </div>

      {/* charge rows */}
      <div style={{ padding: "8px 16px", borderBottom: "1px solid #f0f0f1" }}>
        {charges.map((c) => {
          const active = c.flag && step >= 2;
          const resolved = c.flag && credited;
          return (
            <div key={c.label} style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "8px 0",
              borderBottom: "1px solid #f7f7f7",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {/* status dot */}
                <div style={{
                  width: 7, height: 7, borderRadius: "50%",
                  background: resolved ? "#22c55e" : active ? "#111" : "#d4d4d8",
                  transition: "background 0.4s",
                  flexShrink: 0,
                }} />
                <span style={{
                  fontSize: "0.8rem",
                  color: active && !resolved ? "#111" : "#444",
                  fontWeight: active ? 600 : 400,
                }}>
                  {c.label}
                </span>
                {active && !resolved && (
                  <span style={{
                    fontSize: "0.6rem", padding: "1px 6px", borderRadius: 4,
                    border: "1px solid #111", color: "#111", fontWeight: 600,
                    letterSpacing: "0.04em", textTransform: "uppercase",
                  }}>
                    flagged
                  </span>
                )}
              </div>
              <span style={{
                fontSize: "0.82rem", fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                color: resolved ? "#22c55e" : active ? "#111" : "#555",
                transition: "color 0.4s",
              }}>
                {resolved ? `+${c.amount}` : c.amount}
              </span>
            </div>
          );
        })}
      </div>

      {/* agent log */}
      <div style={{
        padding: "12px 16px",
        background: "#fafafa",
        borderBottom: "1px solid #f0f0f1",
        minHeight: 88,
      }}>
        <div style={{ fontSize: "0.6rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "#aaa", marginBottom: 8 }}>
          Agent log
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {log.map((line, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "flex-start", gap: 7,
              animation: "fadeUp 0.3s ease both",
            }}>
              <span style={{ color: "#aaa", fontSize: "0.7rem", fontFamily: "monospace", flexShrink: 0, marginTop: 1 }}>›</span>
              <span style={{ fontSize: "0.74rem", color: "#444", lineHeight: 1.4, fontFamily: "'SF Mono', 'Fira Code', ui-monospace, monospace" }}>
                {line}
              </span>
            </div>
          ))}
          {step === 1 && log.length === 0 && (
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              {[0,1,2].map(i => (
                <div key={i} style={{
                  width: 4, height: 4, borderRadius: "50%", background: "#ccc",
                  animation: `dot 1.2s ${i * 0.2}s ease-in-out infinite`,
                }} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* result footer */}
      <div style={{
        padding: "12px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: credited ? "#f0fdf4" : "#fff",
        transition: "background 0.6s ease",
      }}>
        <span style={{ fontSize: "0.78rem", fontWeight: 500, color: credited ? "#166534" : "#aaa" }}>
          {credited ? "Credit confirmed" : "Monitoring…"}
        </span>
        <span style={{
          fontSize: "1rem", fontWeight: 800,
          letterSpacing: "-0.03em",
          color: credited ? "#166534" : "#ddd",
          transition: "color 0.5s",
          fontVariantNumeric: "tabular-nums",
        }}>
          {credited ? "+$1,200" : "—"}
        </span>
      </div>

      <style>{`
        @keyframes livePulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
        @keyframes dot { 0%,80%,100%{transform:scale(0.6);opacity:0.3} 40%{transform:scale(1);opacity:1} }
      `}</style>
    </div>
  );
}

/* ── Logo mark ────────────────────────────────────────────────── */
function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <div style={{
      width: size, height: size,
      background: "#111", borderRadius: Math.round(size * 0.18),
      display: "flex", flexDirection: "column",
      alignItems: "flex-start", justifyContent: "center",
      gap: size * 0.12, padding: `${size * 0.2}px ${size * 0.24}px`,
      flexShrink: 0,
    }}>
      {[0.55, 0.38, 0.26].map((pct, i) => (
        <div key={i} style={{ width: size * pct, height: size * 0.09, background: "#fff", borderRadius: 2 }} />
      ))}
    </div>
  );
}

/* ── Integration chips ────────────────────────────────────────── */
const INTEGRATIONS = ["CargoWise", "Magaya", "Oracle TMS", "SAP TM", "Descartes"];

/* ── Main page ────────────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div style={{
      background: "#f5f5f5",
      minHeight: "100vh",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
      color: "#111",
      animation: "pageEnter 0.35s cubic-bezier(0.16,1,0.3,1) both",
    }}>

      {/* ── Nav ── */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 50,
        background: "rgba(245,245,245,0.9)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid #e8e8e8",
        padding: "0 40px", height: 54,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <LogoMark size={26} />
          <span style={{ fontWeight: 700, fontSize: "0.92rem", letterSpacing: "-0.03em", color: "#111" }}>Flexa</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Link href="/login" style={{
            fontSize: "0.82rem", fontWeight: 500, color: "#555",
            padding: "5px 14px", borderRadius: 5,
            border: "1px solid #d4d4d8", textDecoration: "none",
          }}>Sign in</Link>
          <Link href="/signup" style={{
            fontSize: "0.82rem", fontWeight: 600, color: "#fff",
            padding: "5px 14px", borderRadius: 5,
            background: "#111", textDecoration: "none",
          }}>Get started</Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "72px 40px 56px" }}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 64,
          alignItems: "center",
        }}>
          {/* Left — staggered entrance */}
          <div>
            {/* Tag */}
            <div style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              background: "#fff", border: "1px solid #e4e4e7",
              borderRadius: 9999, padding: "4px 12px",
              fontSize: "0.72rem", fontWeight: 500, color: "#555",
              marginBottom: 28, letterSpacing: "0.01em",
              animation: "fadeUp 0.5s 0.05s cubic-bezier(0.16,1,0.3,1) both",
            }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", display: "inline-block" }} />
              Autonomous freight finance ops
            </div>

            <h1 style={{
              fontSize: "clamp(2rem, 4.5vw, 3.2rem)",
              fontWeight: 800, letterSpacing: "-0.04em",
              lineHeight: 1.1, color: "#111",
              marginBottom: 20,
              animation: "fadeUp 0.55s 0.12s cubic-bezier(0.16,1,0.3,1) both",
            }}>
              Fight every<br />overcharge.<br />
              <span style={{ color: "#555" }}>Automatically.</span>
            </h1>

            <p style={{
              fontSize: "0.95rem", color: "#666", lineHeight: 1.7,
              maxWidth: 380, marginBottom: 36,
              animation: "fadeUp 0.55s 0.2s cubic-bezier(0.16,1,0.3,1) both",
            }}>
              Flexa monitors your freight team&apos;s bank balance, catches detention and demurrage overcharges, and disputes them before you even notice — saving thousands every month.
            </p>

            {/* CTAs */}
            <div style={{
              display: "flex", gap: 10, marginBottom: 40,
              animation: "fadeUp 0.55s 0.28s cubic-bezier(0.16,1,0.3,1) both",
            }}>
              <Link href="/signup" style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: "#111", color: "#fff",
                padding: "9px 20px", borderRadius: 6,
                fontWeight: 600, fontSize: "0.875rem", textDecoration: "none",
                letterSpacing: "-0.01em",
              }}>
                Get started
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 6.5h9M8 3l3.5 3.5L8 10"/>
                </svg>
              </Link>
              <Link href="/login" style={{
                display: "inline-flex", alignItems: "center",
                background: "#fff", color: "#111",
                padding: "9px 20px", borderRadius: 6,
                fontWeight: 500, fontSize: "0.875rem", textDecoration: "none",
                border: "1px solid #d4d4d8",
              }}>
                Sign in
              </Link>
            </div>

            {/* Integrations */}
            <div style={{ animation: "fadeUp 0.55s 0.36s cubic-bezier(0.16,1,0.3,1) both" }}>
              <div style={{ fontSize: "0.68rem", color: "#aaa", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                Connects to your existing systems
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {INTEGRATIONS.map((name) => (
                  <span key={name} style={{
                    fontSize: "0.72rem", fontWeight: 500, color: "#555",
                    background: "#fff", border: "1px solid #e4e4e7",
                    padding: "3px 10px", borderRadius: 4,
                  }}>
                    {name}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Right — interactive demo, slides in from right */}
          <div style={{
            display: "flex", justifyContent: "flex-end",
            animation: "fadeRight 0.65s 0.2s cubic-bezier(0.16,1,0.3,1) both",
          }}>
            <AgentDemo />
          </div>
        </div>
      </section>

      {/* ── Stats — soft cards ── */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 40px 56px" }}>
        <Reveal>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {[
              { value: "£2.4M+", label: "Recovered for clients",   sub: "In credit notes & refunds" },
              { value: "47K+",   label: "Charges audited",          sub: "Across all carriers"       },
              { value: "94%",    label: "Dispute success rate",     sub: "Average across all clients" },
            ].map((s) => (
              <div key={s.label} style={{
                background: "#fff",
                border: "1px solid #e8e8e8",
                borderRadius: 10,
                padding: "24px 26px",
              }}>
                <div style={{ fontSize: "2rem", fontWeight: 800, letterSpacing: "-0.04em", color: "#111", fontVariantNumeric: "tabular-nums" }}>
                  {s.value}
                </div>
                <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "#333", marginTop: 6 }}>{s.label}</div>
                <div style={{ fontSize: "0.72rem", color: "#999", marginTop: 2 }}>{s.sub}</div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>

      {/* ── Features ── */}
      <section style={{ background: "#fff", borderTop: "1px solid #e8e8e8", borderBottom: "1px solid #e8e8e8" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "64px 40px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, background: "#e8e8e8", borderRadius: 12, overflow: "hidden" }}>
            {([
              {
                title: "Balance monitoring",
                body: "Tracks every charge against your contract rates. Flags anything that doesn't add up before it hits your account.",
                icon: (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 10h3l2-7 4 14 2-7h5"/>
                  </svg>
                ),
              },
              {
                title: "D&D specialist",
                body: "Detention and demurrage are the #1 source of overcharges. Flexa knows every carrier's free time rules and disputes instantly.",
                icon: (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="10" cy="10" r="8"/><path d="M10 6v4l3 2"/>
                  </svg>
                ),
              },
              {
                title: "Gmail & Outlook sync",
                body: "Connect your inbox. Carrier replies are read automatically — dispute status updates without lifting a finger.",
                icon: (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 5h14v10a1 1 0 01-1 1H4a1 1 0 01-1-1V5z"/><path d="M3 5l7 6 7-6"/>
                  </svg>
                ),
              },
            ] as const).map((f, i) => (
              <Reveal key={f.title} delay={i * 0.08}>
                <div style={{ background: "#fff", padding: "32px 28px", height: "100%" }}>
                  <div style={{
                    width: 40, height: 40,
                    background: "#f5f5f5", borderRadius: 8,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "#111", marginBottom: 16,
                  }}>
                    {f.icon}
                  </div>
                  <h3 style={{ fontSize: "0.9rem", fontWeight: 600, letterSpacing: "-0.02em", marginBottom: 8, color: "#111" }}>
                    {f.title}
                  </h3>
                  <p style={{ fontSize: "0.82rem", color: "#666", lineHeight: 1.65 }}>
                    {f.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── What it catches ── */}
      <section style={{ borderTop: "1px solid #e8e8e8" }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "64px 40px" }}>
          <Reveal>
            <div style={{ fontSize: "0.68rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em", color: "#aaa", marginBottom: 10 }}>
              What Flexa catches
            </div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 700, letterSpacing: "-0.03em", color: "#111", marginBottom: 40 }}>
              The charges your team misses every month
            </h2>
          </Reveal>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
            {([
              { title: "Detention overcharges",     body: "Carriers bill for days in detention that never happened. Flexa checks your booking against the invoice and disputes automatically." },
              { title: "Demurrage miscalculations", body: "Free time is often miscounted. Flexa cross-references port reports to catch charges with incorrect start dates." },
              { title: "Duplicate charges",         body: "The same fee billed twice across separate invoices. Flexa cross-references every line across your entire invoice history." },
              { title: "THC & surcharge creep",     body: "Terminal handling and surcharges inflate silently. Flexa compares every charge to your contracted rate card and flags deviations." },
              { title: "Missed customer rebills",   body: "Costs you paid that should be passed on. Flexa identifies the shipment, the customer, and drafts the rebill automatically." },
              { title: "Unapproved rate increases", body: "Carriers quietly bump rates mid-contract. Flexa catches the delta and flags it for dispute before you pay." },
            ] as const).map((f, i) => (
              <Reveal key={f.title} delay={i * 0.05}>
                <div style={{
                  background: "#fff", border: "1px solid #e8e8e8",
                  borderRadius: 10, padding: "22px 24px",
                  display: "flex", gap: 14, alignItems: "flex-start",
                }}>
                  <div style={{ width: 20, height: 20, borderRadius: 5, background: "#f5f5f5", border: "1px solid #e8e8e8", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                    <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#111" }} />
                  </div>
                  <div>
                    <div style={{ fontSize: "0.84rem", fontWeight: 600, color: "#111", marginBottom: 5 }}>{f.title}</div>
                    <div style={{ fontSize: "0.78rem", color: "#666", lineHeight: 1.6 }}>{f.body}</div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA — bordered, not black-filled ── */}
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 40px 72px" }}>
        <Reveal>
          <div style={{
            border: "1px solid #d4d4d8",
            borderRadius: 12,
            padding: "52px 48px",
            textAlign: "center",
            background: "#fff",
          }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em", color: "#aaa", marginBottom: 16 }}>
              Start saving
            </div>
            <h2 style={{ fontSize: "1.8rem", fontWeight: 800, color: "#111", letterSpacing: "-0.04em", marginBottom: 12 }}>
              Stop the leak. Start today.
            </h2>
            <p style={{ fontSize: "0.88rem", color: "#777", marginBottom: 32, maxWidth: 360, margin: "0 auto 32px" }}>
              Most freight teams recover 3–8% of their annual carrier spend in the first 90 days.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <Link href="/signup" style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: "#111", color: "#fff",
                padding: "10px 22px", borderRadius: 6,
                fontWeight: 700, fontSize: "0.875rem", textDecoration: "none",
                letterSpacing: "-0.01em",
              }}>
                Create free account
                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 6.5h9M8 3l3.5 3.5L8 10"/>
                </svg>
              </Link>
              <Link href="/login" style={{
                display: "inline-flex", alignItems: "center",
                background: "#fff", color: "#111",
                padding: "10px 22px", borderRadius: 6,
                fontWeight: 500, fontSize: "0.875rem", textDecoration: "none",
                border: "1px solid #d4d4d8",
              }}>
                Sign in
              </Link>
            </div>
          </div>
        </Reveal>
      </div>

      {/* ── Footer ── */}
      <footer style={{
        borderTop: "1px solid #e8e8e8",
        padding: "22px 40px",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        background: "#f5f5f5",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <LogoMark size={20} />
          <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#111", letterSpacing: "-0.02em" }}>Flexa</span>
        </div>
        <span style={{ fontSize: "0.72rem", color: "#aaa" }}>
          © {new Date().getFullYear()} Flexa. All rights reserved.
        </span>
      </footer>
    </div>
  );
}
