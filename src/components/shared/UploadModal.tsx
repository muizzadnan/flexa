"use client";

import { useState, useRef } from "react";
import { uploadInvoice } from "@/lib/firestore";

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (id: string) => void;
}

const UploadIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 15V4M8 8l4-4 4 4"/>
    <path d="M3 15v3a2 2 0 002 2h14a2 2 0 002-2v-3"/>
  </svg>
);

const FileIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 2h10l4 4v16H5V2z"/>
    <path d="M15 2v4h4"/>
    <path d="M8 10h8M8 13h8M8 16h5"/>
  </svg>
);

const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
    <path d="M2 2l10 10M12 2L2 12"/>
  </svg>
);

export default function UploadModal({ isOpen, onClose, onSuccess }: UploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [carrier, setCarrier] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const id = await uploadInvoice(file, { carrier, notes });
      onSuccess(id);
      setFile(null);
      setCarrier("");
      setNotes("");
      onClose();
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.4)",
        backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center",
        animation: "fadeIn 150ms ease-out",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 500, maxWidth: "92vw",
          background: "var(--bg-root)",
          border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-lg)",
          padding: "var(--space-lg)",
          boxShadow: "var(--shadow-xl)",
          animation: "fadeInUp 250ms cubic-bezier(0.16,1,0.3,1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-lg)" }}>
          <div>
            <h2 style={{ fontSize: "0.95rem", fontWeight: 600, letterSpacing: "-0.01em" }}>
              Upload Carrier Invoice
            </h2>
            <p style={{ fontSize: "0.78rem", color: "var(--text-tertiary)", marginTop: 2 }}>
              PDF, Excel, CSV, or image — up to 25 MB
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 28, height: 28,
              display: "flex", alignItems: "center", justifyContent: "center",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              borderRadius: "var(--radius-xs)",
              cursor: "pointer",
              color: "var(--text-secondary)",
              flexShrink: 0,
            }}
          >
            <CloseIcon />
          </button>
        </div>

        {/* Drop Zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `1.5px dashed ${dragOver ? "var(--text-primary)" : "var(--border-strong)"}`,
            borderRadius: "var(--radius-md)",
            padding: "var(--space-2xl) var(--space-lg)",
            textAlign: "center",
            cursor: "pointer",
            marginBottom: "var(--space-md)",
            background: dragOver ? "var(--bg-elevated)" : "var(--bg-surface)",
            transition: "all 150ms",
          }}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.xlsx,.xls,.csv,image/*"
            style={{ display: "none" }}
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          <div style={{ color: dragOver ? "var(--text-primary)" : "var(--text-tertiary)", marginBottom: "var(--space-sm)" }}>
            {file ? <FileIcon /> : <UploadIcon />}
          </div>
          {file ? (
            <div>
              <div style={{ fontWeight: 600, fontSize: "0.875rem" }}>{file.name}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", marginTop: 3 }}>
                {(file.size / 1024).toFixed(0)} KB — click to change
              </div>
            </div>
          ) : (
            <div>
              <div style={{ fontWeight: 500, fontSize: "0.875rem", marginBottom: 3 }}>
                Drop file here, or click to browse
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)" }}>
                Supports PDF, Excel, CSV, or images
              </div>
            </div>
          )}
        </div>

        {/* Carrier */}
        <div style={{ marginBottom: "var(--space-md)" }}>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Carrier (optional)
          </label>
          <select
            value={carrier}
            onChange={(e) => setCarrier(e.target.value)}
            style={{ width: "100%" }}
          >
            <option value="">Auto-detect from invoice</option>
            <option value="Maersk">Maersk</option>
            <option value="MSC">MSC</option>
            <option value="CMA CGM">CMA CGM</option>
            <option value="Hapag-Lloyd">Hapag-Lloyd</option>
            <option value="ONE">ONE</option>
            <option value="Evergreen">Evergreen</option>
            <option value="COSCO">COSCO</option>
            <option value="ZIM">ZIM</option>
            <option value="Yang Ming">Yang Ming</option>
          </select>
        </div>

        {/* Notes */}
        <div style={{ marginBottom: "var(--space-md)" }}>
          <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Rush review, dispute expected"
            rows={2}
            style={{ width: "100%", resize: "vertical" }}
          />
        </div>

        {/* Process steps */}
        <div className="agent-message" style={{ fontSize: "0.75rem", marginBottom: "var(--space-md)" }}>
          {`After upload, the agent will:
1. Extract all charges from the invoice
2. Match them to your shipment records
3. Audit each charge against contracts
4. Flag overcharges and draft disputes
5. Report back within minutes`}
        </div>

        {/* Actions */}
        <div style={{ display: "flex", gap: "var(--space-sm)", justifyContent: "flex-end" }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={handleUpload}
            disabled={!file || uploading}
            style={{ opacity: !file || uploading ? 0.4 : 1 }}
          >
            {uploading ? "Processing…" : "Upload & Audit"}
          </button>
        </div>
      </div>
    </div>
  );
}
