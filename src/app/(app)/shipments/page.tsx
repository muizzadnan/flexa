"use client";

const mockShipments = [
  { ref: "IMP-240981", customer: "Global Trade Co.", origin: "Shanghai", destination: "Felixstowe", carrier: "MSC", vessel: "MSC LUCIA", status: "Discharged", containers: 1, eta: "2026-04-10" },
  { ref: "EXP-240981", customer: "Meridian Logistics", origin: "Rotterdam", destination: "Jebel Ali", carrier: "Hapag-Lloyd", vessel: "BERLIN EXPRESS", status: "In Transit", containers: 2, eta: "2026-05-02" },
  { ref: "IMP-241102", customer: "Northern Foods Ltd", origin: "Ningbo", destination: "Felixstowe", carrier: "Maersk", vessel: "MAERSK ENSHI", status: "Discharged", containers: 1, eta: "2026-04-12" },
  { ref: "IMP-241205", customer: "TexPro International", origin: "Ho Chi Minh", destination: "Southampton", carrier: "CMA CGM", vessel: "CMA CGM MOZART", status: "Loaded", containers: 3, eta: "2026-05-15" },
  { ref: "EXP-241310", customer: "AgriWorld PLC", origin: "Felixstowe", destination: "Santos", carrier: "ONE", vessel: "ONE CONTINUITY", status: "Booked", containers: 2, eta: "2026-05-20" },
];

const statusColors: Record<string, string> = {
  Discharged: "badge-approve",
  "In Transit": "badge-sent",
  Loaded: "badge-escalate",
  Booked: "badge-drafted",
};

export default function ShipmentsPage() {
  return (
    <div>
      <div className="page-header animate-in">
        <div className="page-header-row">
          <div>
            <h1 className="page-title">Shipments</h1>
            <p className="page-subtitle">{mockShipments.length} shipment files linked to the audit engine</p>
          </div>
          <button className="btn btn-primary">Add Shipment</button>
        </div>
      </div>

      <div className="table-container animate-in animate-in-delay-1">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Customer</th>
              <th>Route</th>
              <th>Carrier / Vessel</th>
              <th>Containers</th>
              <th>ETA</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {mockShipments.map((s) => (
              <tr key={s.ref}>
                <td className="mono" style={{ fontWeight: 600, color: "var(--text-primary)" }}>{s.ref}</td>
                <td>{s.customer}</td>
                <td>{s.origin} → {s.destination}</td>
                <td>
                  <div>{s.carrier}</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", fontFamily: "var(--font-mono)" }}>{s.vessel}</div>
                </td>
                <td>{s.containers}</td>
                <td className="mono">{s.eta}</td>
                <td><span className={`badge ${statusColors[s.status] || "badge-drafted"}`}>{s.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
