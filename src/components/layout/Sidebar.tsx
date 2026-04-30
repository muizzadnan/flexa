"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";

/* ── Inline SVG icon set — 15×15 stroke icons ── */
const Icon = {
  dashboard: (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.5" y="1.5" width="5" height="5" rx="0.75"/>
      <rect x="8.5" y="1.5" width="5" height="5" rx="0.75"/>
      <rect x="1.5" y="8.5" width="5" height="5" rx="0.75"/>
      <rect x="8.5" y="8.5" width="5" height="5" rx="0.75"/>
    </svg>
  ),
  invoice: (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 1.5h6L12 4.5v9H3v-12z"/>
      <path d="M9 1.5V4.5H12"/>
      <path d="M5 7h5M5 9h5M5 11h3"/>
    </svg>
  ),
  dispute: (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 5.5L5.5 1.5M9.5 13.5L13.5 9.5"/>
      <path d="M4 1.5H1.5V4M11 13.5h2.5v-2.5"/>
      <path d="M7.5 5.5v4M7.5 11v.5"/>
    </svg>
  ),
  shipment: (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="1.5" y="4.5" width="12" height="9" rx="0.75"/>
      <path d="M1.5 7.5h12"/>
      <path d="M5.5 4.5V3a1 1 0 011-1h2a1 1 0 011 1v1.5"/>
    </svg>
  ),
  settings: (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 4.5h12M1.5 7.5h12M1.5 10.5h12"/>
      <circle cx="5" cy="4.5" r="1.25" fill="currentColor" stroke="none"/>
      <circle cx="9.5" cy="7.5" r="1.25" fill="currentColor" stroke="none"/>
      <circle cx="6.5" cy="10.5" r="1.25" fill="currentColor" stroke="none"/>
    </svg>
  ),
};

const navItems = [
  {
    section: "Overview",
    items: [
      { href: "/dashboard", label: "Daily Briefing", icon: Icon.dashboard, badge: null },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/invoices",  label: "Invoices",  icon: Icon.invoice,  badge: null },
      { href: "/disputes",  label: "Disputes",  icon: Icon.dispute,  badge: "3" },
      { href: "/shipments", label: "Shipments", icon: Icon.shipment, badge: null },
    ],
  },
  {
    section: "Configuration",
    items: [
      { href: "/settings", label: "Dispute Policy", icon: Icon.settings, badge: null },
    ],
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-header">
        <Link href="/" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="sidebar-logo" style={{ cursor: "pointer" }}>
            <div className="sidebar-logo-icon" aria-hidden="true">
              <div className="sidebar-logo-bar" />
              <div className="sidebar-logo-bar" />
              <div className="sidebar-logo-bar" />
            </div>
            <div>
              <div className="sidebar-logo-text">Flexa</div>
              <div className="sidebar-logo-tag">Autonomous Agent</div>
            </div>
          </div>
        </Link>
      </div>

      {/* Nav */}
      <nav className="sidebar-nav">
        {navItems.map((section) => (
          <div key={section.section}>
            <div className="nav-section-title">{section.section}</div>
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${pathname === item.href ? "active" : ""}`}
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge && <span className="nav-badge">{item.badge}</span>}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer — user + sign out */}
      <div style={{
        padding: "var(--space-md)",
        borderTop: "1px solid var(--border-subtle)",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}>
        {user && (
          <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {user.displayName || user.email}
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ display: "inline-block", width: 6, height: 6, borderRadius: "50%", background: "#22c55e" }} />
            <span style={{ fontSize: "0.7rem", color: "var(--text-tertiary)" }}>Agent active</span>
          </div>
          <button
            onClick={handleSignOut}
            style={{
              fontSize: "0.7rem", color: "var(--text-tertiary)", background: "none",
              border: "none", cursor: "pointer", padding: "2px 4px",
              borderRadius: "var(--radius-xs)",
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}
