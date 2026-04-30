"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";

const GoogleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M15.68 8.182c0-.57-.051-1.117-.146-1.644H8v3.11h4.306a3.68 3.68 0 01-1.596 2.415v2.008h2.583c1.512-1.393 2.386-3.445 2.386-5.89z" fill="#4285F4"/>
    <path d="M8 16c2.16 0 3.97-.716 5.293-1.929l-2.583-2.008c-.716.48-1.632.764-2.71.764-2.083 0-3.847-1.407-4.477-3.298H.854v2.073A7.997 7.997 0 008 16z" fill="#34A853"/>
    <path d="M3.523 9.529A4.82 4.82 0 013.272 8c0-.529.09-1.044.251-1.529V4.398H.854A7.997 7.997 0 000 8c0 1.29.309 2.512.854 3.602l2.67-2.073z" fill="#FBBC05"/>
    <path d="M8 3.18c1.174 0 2.228.404 3.058 1.196l2.294-2.294C11.966.79 10.157 0 8 0A7.997 7.997 0 00.854 4.398L3.523 6.47C4.153 4.58 5.917 3.18 8 3.18z" fill="#EA4335"/>
  </svg>
);

export default function SignupPage() {
  const { signUp, signInWithGoogle, user, loading, error } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!loading && user) router.replace("/dashboard");
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (password.length < 6) { setFormError("Password must be at least 6 characters."); return; }
    setSubmitting(true);
    try {
      await signUp(email, password, name);
      router.replace("/dashboard");
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setFormError("");
    setSubmitting(true);
    try {
      await signInWithGoogle();
      router.replace("/dashboard");
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = formError || error;

  return (
    <div style={{
      minHeight: "100vh", background: "#fafafa",
      display: "flex", flexDirection: "column",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
    }}>
      {/* Top bar */}
      <div style={{ padding: "20px 32px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Link href="/" style={{ display: "flex", alignItems: "center", gap: 8, textDecoration: "none" }}>
          <div style={{
            width: 28, height: 28, background: "#09090b", borderRadius: 5,
            display: "flex", flexDirection: "column", alignItems: "flex-start",
            justifyContent: "center", gap: 3.5, padding: "6px 7px",
          }}>
            {[14, 10, 7].map((w, i) => (
              <div key={i} style={{ width: w, height: 2.5, background: "#fff", borderRadius: 2 }} />
            ))}
          </div>
          <span style={{ fontWeight: 700, fontSize: "0.9rem", letterSpacing: "-0.02em", color: "#09090b" }}>Flexa</span>
        </Link>
        <Link href="/login" style={{ fontSize: "0.82rem", color: "#52525b", textDecoration: "none" }}>
          Have an account? <strong style={{ color: "#09090b" }}>Sign in</strong>
        </Link>
      </div>

      {/* Card */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
        <div style={{
          width: 400, background: "#fff",
          border: "1px solid #e4e4e7", borderRadius: 12,
          padding: "36px 32px",
          boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
        }}>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700, letterSpacing: "-0.03em", marginBottom: 4, color: "#09090b" }}>
            Create account
          </h1>
          <p style={{ fontSize: "0.84rem", color: "#71717a", marginBottom: 28 }}>
            Start recovering carrier overcharges today.
          </p>

          {/* Google */}
          <button
            onClick={handleGoogle}
            disabled={submitting}
            style={{
              width: "100%", padding: "9px 16px",
              background: "#fff", border: "1px solid #d4d4d8",
              borderRadius: 6, cursor: submitting ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              fontSize: "0.875rem", fontWeight: 500, color: "#09090b",
              opacity: submitting ? 0.5 : 1, marginBottom: 20, fontFamily: "inherit",
            }}
          >
            <GoogleIcon />
            Continue with Google
          </button>

          {/* Divider */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <div style={{ flex: 1, height: 1, background: "#f0f0f1" }} />
            <span style={{ fontSize: "0.72rem", color: "#a1a1aa", textTransform: "uppercase", letterSpacing: "0.06em" }}>or</span>
            <div style={{ flex: 1, height: 1, background: "#f0f0f1" }} />
          </div>

          {displayError && (
            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 6, padding: "10px 12px", fontSize: "0.82rem", color: "#b91c1c", marginBottom: 16 }}>
              {displayError}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#52525b", marginBottom: 5, letterSpacing: "0.02em" }}>
                Full name
              </label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Smith" required
                style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: "1px solid #d4d4d8", fontSize: "0.875rem", outline: "none", fontFamily: "inherit" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#52525b", marginBottom: 5, letterSpacing: "0.02em" }}>
                Work email
              </label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required
                style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: "1px solid #d4d4d8", fontSize: "0.875rem", outline: "none", fontFamily: "inherit" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 600, color: "#52525b", marginBottom: 5, letterSpacing: "0.02em" }}>
                Password
              </label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min. 6 characters" required
                style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: "1px solid #d4d4d8", fontSize: "0.875rem", outline: "none", fontFamily: "inherit" }} />
            </div>
            <button
              type="submit"
              disabled={submitting || !email || !password || !name}
              style={{
                width: "100%", padding: "9px 16px", marginTop: 4,
                background: "#09090b", color: "#fff",
                border: "none", borderRadius: 6, cursor: submitting ? "not-allowed" : "pointer",
                fontSize: "0.875rem", fontWeight: 600, letterSpacing: "-0.01em",
                opacity: submitting || !email || !password || !name ? 0.4 : 1,
                fontFamily: "inherit",
              }}
            >
              {submitting ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p style={{ fontSize: "0.72rem", color: "#a1a1aa", textAlign: "center", marginTop: 20, lineHeight: 1.6 }}>
            By signing up you agree to our terms of service.
          </p>
        </div>
      </div>
    </div>
  );
}
