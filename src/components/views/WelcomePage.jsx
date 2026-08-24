import React, { useState } from "react";
import { C, Btn, inp, Field, Card } from "../../utils/helpers.jsx";

export function WelcomePage({ hospital = {}, onSave }) {
  const [name, setName] = useState(hospital.name || "");
  const [facilityType, setFacilityType] = useState(hospital.facilityType || "Hospital");
  const [address, setAddress] = useState(hospital.address || "");
  const [phone, setPhone] = useState(hospital.phone || "");
  const [logoUri, setLogoUri] = useState(hospital.logoUri || "");

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        setLogoUri(evt.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Please enter your facility name.");
      return;
    }
    onSave({
      ...hospital,
      name: name.trim(),
      facilityType,
      address: address.trim(),
      phone: phone.trim(),
      logoUri: logoUri || hospital.logoUri || "",
      showLogoInPDF: true,
      setupDone: true
    });
  };

  return (
    <div style={{ minHeight: "100vh", background: C.primary, display: "flex", alignItems: "center", justifyContent: "center", padding: 20, fontFamily: "'Inter', system-ui, sans-serif" }}>
      <Card style={{ width: "100%", maxWidth: 540, padding: 32, boxShadow: "0 20px 25px -5px rgba(0,0,0,0.3)" }}>
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ width: 72, height: 72, borderRadius: 16, background: "#ffffff", border: `1px solid ${C.border}`, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 8, marginBottom: 12, boxShadow: "0 4px 12px rgba(0,0,0,0.08)", overflow: "hidden" }}>
            <img src={logoUri || hospital.logoUri || "/icons/icon.png"} alt="Facility Logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} onError={(e) => { e.target.src = "/icons/icon.png"; }} />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 700, color: C.text, margin: "0 0 6px 0" }}>Welcome to MedLIMS</h2>
          <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>
            Initial Setup: Configure your laboratory details, classification, and branding.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Facility / Laboratory Name *">
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. City General Hospital / Community Diagnostic Laboratory" style={inp({ width: "100%", fontWeight: 600, fontSize: 14 })} required autoFocus />
          </Field>

          {/* Facility Type Selector */}
          <div style={{ padding: 12, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase" }}>
              Facility Classification *
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {[
                { id: "Hospital", label: "Hospital", note: "Includes Ward" },
                { id: "Freestanding", label: "Freestanding", note: "No Ward" },
                { id: "RHU Lab", label: "RHU Lab", note: "No Ward" }
              ].map((t) => {
                const isSel = facilityType === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setFacilityType(t.id)}
                    style={{
                      padding: "10px 8px",
                      borderRadius: 6,
                      border: `1.5px solid ${isSel ? C.accent : C.border}`,
                      background: isSel ? C.accentLight : "#fff",
                      cursor: "pointer",
                      textAlign: "center",
                      display: "flex",
                      flexDirection: "column",
                      gap: 2
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: 12, color: isSel ? C.primary : C.text }}>{t.label}</span>
                    <span style={{ fontSize: 10, color: C.muted }}>{t.note}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <Field label="Address">
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Building No., Street Name, City, Province" style={inp({ width: "100%" })} />
          </Field>

          <Field label="Contact Phone Number">
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. (02) 8123-4567 / 0917-123-4567" style={inp({ width: "100%" })} />
          </Field>

          <div style={{ padding: 14, border: `1px solid ${C.border}`, borderRadius: 8, background: C.surface, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 12, color: C.text }}>Upload Facility Logo</div>
              <div style={{ fontSize: 11, color: C.muted }}>Appears on LIMS header and printed PDF reports</div>
            </div>

            <div>
              <input type="file" accept="image/*" onChange={handleLogoUpload} id="welcome-logo-upload" style={{ display: "none" }} />
              <label htmlFor="welcome-logo-upload" style={Btn("ghost", { height: 32, cursor: "pointer", fontSize: 11.5 })}>
                Select Photo
              </label>
            </div>
          </div>

          <button type="submit" style={Btn("accent", { width: "100%", height: 42, justifyContent: "center", fontSize: 14, marginTop: 8 })}>
            Complete Setup & Start LIMS
          </button>
        </form>
      </Card>
    </div>
  );
}
