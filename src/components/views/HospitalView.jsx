import React, { useState, useEffect } from "react";
import { C, Btn, inp, Field, Card, CardHead } from "../../utils/helpers.jsx";
import { Icon } from "../common/Icons.jsx";
import { seedMockData } from "../../utils/seedData.js";
import { db } from "../../utils/db.js";

export function HospitalView({ data = {}, onSave, onShowDialog }) {
  const [name, setName] = useState(data.name || "");
  const [facilityType, setFacilityType] = useState(data.facilityType || "Hospital"); // "Hospital" | "Freestanding" | "RHU Lab"
  const [address, setAddress] = useState(data.address || "");
  const [phone, setPhone] = useState(data.phone || "");
  const [email, setEmail] = useState(data.email || "");
  const [logoUri, setLogoUri] = useState(data.logoUri || "");
  const [showLogoInPDF, setShowLogoInPDF] = useState(data.showLogoInPDF ?? true);
  const [saved, setSaved] = useState(false);
  const [pdfFolder, setPdfFolder] = useState("");

  // Mock Data Seeder State
  const [seeding, setSeeding] = useState(false);
  const [seedStatus, setSeedStatus] = useState("");

  useEffect(() => {
    if (window.electronAPI && window.electronAPI.getPDFFolder) {
      window.electronAPI.getPDFFolder().then((folder) => {
        if (folder) setPdfFolder(folder);
      });
    }
  }, []);

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        setLogoUri(evt.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePickFolder = async () => {
    if (window.electronAPI && window.electronAPI.pickFolder) {
      const res = await window.electronAPI.pickFolder();
      if (!res.canceled && res.path) {
        await window.electronAPI.setPDFFolder(res.path);
        setPdfFolder(res.path);
      }
    }
  };

  const handleOpenFolder = () => {
    if (window.electronAPI && window.electronAPI.openFolder) {
      window.electronAPI.openFolder(pdfFolder);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      if (onShowDialog) {
        onShowDialog({ title: "Name Required", message: "Please enter your laboratory or facility name." });
      } else {
        alert("Please enter your laboratory or facility name.");
      }
      return;
    }

    onSave({
      ...data,
      name: name.trim(),
      facilityType,
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      logoUri,
      showLogoInPDF,
      setupDone: true
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleRunMockSeeder = async () => {
    const doSeed = async () => {
      try {
        setSeeding(true);
        setSeedStatus("Starting generator...");
        await seedMockData((msg) => setSeedStatus(msg));
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      } catch (err) {
        setSeeding(false);
        setSeedStatus("Error: " + err.message);
      }
    };

    if (onShowDialog) {
      onShowDialog({
        title: "Load Mock Test Dataset?",
        message: "This will populate your database with 5 Requesting Physicians, ~1,000 Patients with repeat visits, and daily referral records from August 2025 to today (~50/day across CBC, Chem, UA & Fecalysis).",
        type: "confirm",
        onConfirm: doSeed
      });
    } else if (confirm("Load daily mock data from Aug 2025 to today?")) {
      doSeed();
    }
  };

  const handleClearDatabase = async () => {
    const doClear = async () => {
      try {
        await db.results.clear();
        await db.patients.clear();
        await db.drafts.clear();
        alert("Patients, results, and drafts have been cleared.");
        window.location.reload();
      } catch (e) {
        alert("Failed to clear: " + e.message);
      }
    };

    if (onShowDialog) {
      onShowDialog({
        title: "Clear Test Records?",
        message: "Are you sure you want to clear all patient and exam result records from the database?",
        type: "confirm",
        onConfirm: doClear
      });
    } else if (confirm("Clear all patient and exam records?")) {
      doClear();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 840, margin: "0 auto" }}>
      <Card style={{ padding: "16px 20px", background: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: C.accentLight, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="hospitalinfo" size={22} color={C.accent} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: C.text }}>Laboratory Information & Setup</div>
            <div style={{ fontSize: 11.5, color: C.muted }}>Configure laboratory demographics, facility classification, PDF letterhead, and system options</div>
          </div>
        </div>
      </Card>

      <Card>
        <CardHead title="Laboratory Demographics & Branding" sub="This information defines your laboratory letterhead and report headers" icon={<Icon name="hospital" size={18} color={C.accent} />} />
        <form onSubmit={handleSubmit} style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Laboratory / Facility Name *">
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. City General Hospital Laboratory / Metro Diagnostic Lab" style={inp({ width: "100%", fontWeight: 600, fontSize: 14 })} required />
          </Field>

          {/* Facility Classification Toggle */}
          <div style={{ padding: 14, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.04em" }}>
              Facility Classification / Laboratory Type *
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
              {[
                { id: "Hospital", label: "Hospital", desc: "Includes Ward / Room fields in entry, templates, and PDF reports" },
                { id: "Freestanding", label: "Freestanding Lab", desc: "Removes Ward / Room field (Outpatient & Walk-in focus)" },
                { id: "RHU Lab", label: "RHU Laboratory", desc: "Rural Health Unit — removes Ward / Room field automatically" }
              ].map((type) => {
                const isSelected = facilityType === type.id;
                return (
                  <div
                    key={type.id}
                    onClick={() => setFacilityType(type.id)}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 8,
                      border: `1.5px solid ${isSelected ? C.accent : C.border}`,
                      background: isSelected ? C.accentLight : "#fff",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                      transition: "all 0.12s ease"
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <span style={{ fontWeight: 700, fontSize: 13, color: isSelected ? C.primary : C.text }}>
                        {type.label}
                      </span>
                      <input
                        type="radio"
                        name="facilityType"
                        checked={isSelected}
                        onChange={() => setFacilityType(type.id)}
                        style={{ accentColor: C.accent }}
                      />
                    </div>
                    <span style={{ fontSize: 10.5, color: C.muted, lineHeight: 1.35 }}>
                      {type.desc}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <Field label="Complete Laboratory Address">
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Building No., Street Name, City, Province" style={inp({ width: "100%" })} />
          </Field>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <Field label="Contact Phone / Landline">
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(02) 8123-4567 / 0917-123-4567" style={inp({ width: "100%" })} />
            </Field>

            <Field label="Official Email Address">
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="lab@hospital.com" style={inp({ width: "100%" })} />
            </Field>
          </div>

          <div style={{ padding: 16, border: `1px solid ${C.border}`, borderRadius: 10, background: C.surface, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>Report Logo & Watermark</div>

            <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
              {logoUri ? (
                <img src={logoUri} alt="Laboratory Logo" style={{ width: 72, height: 72, objectFit: "contain", border: `1px solid ${C.border}`, borderRadius: 8, background: "#fff", padding: 4 }} onError={(e) => { e.target.src = "/icons/icon.png"; }} />
              ) : (
                <div style={{ width: 72, height: 72, border: `2px dashed ${C.faint}`, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted, fontSize: 11 }}>
                  No Logo
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <input type="file" accept="image/*" onChange={handleLogoUpload} id="logo-upload" style={{ display: "none" }} />
                <label htmlFor="logo-upload" style={Btn("ghost", { height: 32, cursor: "pointer", fontSize: 12 })}>
                  Upload Logo Image
                </label>

                {logoUri && (
                  <button type="button" onClick={() => setLogoUri("")} style={Btn("danger", { height: 28, fontSize: 11 })}>
                    Remove Logo
                  </button>
                )}
              </div>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.text, cursor: "pointer", marginTop: 4 }}>
              <input type="checkbox" checked={showLogoInPDF} onChange={(e) => setShowLogoInPDF(e.target.checked)} />
              Include logo background watermark on generated PDF reports
            </label>
          </div>

          <div style={{ padding: 16, border: `1px solid ${C.border}`, borderRadius: 10, background: C.surface, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: C.text }}>Saved PDF Folder Destination</div>
            <div style={{ fontSize: 11.5, color: C.muted }}>Current Folder: <strong>{pdfFolder || "Default App Data Directory"}</strong></div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" onClick={handlePickFolder} style={Btn("ghost", { height: 32, fontSize: 12 })}>
                Change Save Folder
              </button>
              <button type="button" onClick={handleOpenFolder} style={Btn("ghost", { height: 32, fontSize: 12 })}>
                Open Saved PDFs Folder
              </button>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 }}>
            {saved ? (
              <span style={{ color: C.success, fontWeight: 600, fontSize: 13 }}>✓ Laboratory settings saved successfully!</span>
            ) : (
              <div />
            )}

            <button type="submit" style={Btn("accent", { height: 40, padding: "0 24px" })}>
              Save Laboratory Settings
            </button>
          </div>
        </form>
      </Card>

      {/* ── DEMO & MOCK DATA TOOLS ── */}
      <Card style={{ padding: 20, borderTop: `4px solid #7c3aed` }}>
        <CardHead
          title="Demo Dataset & High-Volume Testing Tools"
          sub="Instantly generate mock physicians, recurring patients, and test records"
          icon={<Icon name="parameters" size={18} color="#7c3aed" />}
        />

        <div style={{ padding: "16px 0 0 0", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.5 }}>
            Generate <strong>5 Requesting Physicians</strong>, <strong>~1,000 Patients with repeat visits</strong>, and daily laboratory referrals from <strong>August 2025 to today (~50 tests/day)</strong> across CBC, Blood Chemistry, Urinalysis, and Fecalysis.
          </div>

          {seedStatus && (
            <div style={{ padding: "10px 14px", background: "#f5f3ff", color: "#6d28d9", borderRadius: 8, fontSize: 12, fontWeight: 700, border: "1px solid #ddd6fe" }}>
              {seedStatus}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              disabled={seeding}
              onClick={handleRunMockSeeder}
              style={{
                ...Btn("accent", { height: 38, padding: "0 20px", fontSize: 13 }),
                background: "#7c3aed",
                opacity: seeding ? 0.7 : 1
              }}
            >
              {seeding ? "Generating Data..." : "Generate Daily Mock Data (Aug 2025 – Today)"}
            </button>

            <button
              type="button"
              disabled={seeding}
              onClick={handleClearDatabase}
              style={Btn("danger", { height: 38, padding: "0 18px", fontSize: 12.5 })}
            >
              Clear Exam & Patient Database
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}
