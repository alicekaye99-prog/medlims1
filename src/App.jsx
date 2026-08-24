import React, { useState, useEffect, startTransition } from "react";
import { SECTIONS, DEFAULT_TESTS, loadLicense, saveLicense, verifyLicenseSig, licenseStatus, WEBHOOK_URL, getDeviceName, getDeviceId } from "./constants/data.js";
import { C, Btn, toInputDate, uid, DialogModal } from "./utils/helpers.jsx";
import {
  db,
  initDatabase,
  dbSavePatients,
  dbSaveResults,
  dbSaveSingleResult,
  dbDeleteResult,
  dbSaveStaff,
  dbSaveTests,
  dbSaveHospital,
  dbSaveAccounts,
  dbSaveDraft,
  dbDeleteDraft,
  dbSaveLicense,
  dbGetLicense
} from "./utils/db.js";
import { downloadResultAsPDF, generateResultPDFDataUri, generateBatchPDFDataUri } from "./utils/pdfGenerator.js";
import { Icon } from "./components/common/Icons.jsx";

import { SerialKeyGate, LicenseExpiredGate } from "./components/gates/SerialKeyGate.jsx";
import { SwitchProfileModal } from "./components/common/SwitchProfileModal.jsx";
import { PDFPreviewModal } from "./components/common/PDFPreviewModal.jsx";
import { DashboardView } from "./components/views/DashboardView.jsx";
import { LabEntry } from "./components/views/LabEntry.jsx";
import { SummaryView } from "./components/views/SummaryView.jsx";
import { ReportsView } from "./components/views/ReportsView.jsx";
import { PatientsView } from "./components/views/PatientsView.jsx";
import { PhysiciansView } from "./components/views/PhysiciansView.jsx";
import { PersonnelView } from "./components/views/PersonnelView.jsx";
import { ParametersView } from "./components/views/ParametersView.jsx";
import { HospitalView } from "./components/views/HospitalView.jsx";
import { WelcomePage } from "./components/views/WelcomePage.jsx";
import { LoginPage } from "./components/views/LoginPage.jsx";
import { AccountsView } from "./components/views/AccountsView.jsx";
import { TemplatesView } from "./components/views/TemplatesView.jsx";
import { BarcodeView } from "./components/views/BarcodeView.jsx";

export default function App() {
  const [licState, setLicState] = useState("checking");
  const [licData, setLicData] = useState(null);
  const [showKeyEntry, setShowKeyEntry] = useState(false);

  // Background Cloud Sync & Check with Facility Name Extraction
  const recheckSheet = async (lic, customHospitalName = "") => {
    if (!lic || !WEBHOOK_URL) return "ok";
    try {
      const devName = await getDeviceName();
      const devId = lic.deviceId || await getDeviceId();
      const sKey = lic.serialKey || "";
      const kHash = lic.keyHash || "";

      let facilityName = customHospitalName;
      if (!facilityName) {
        try {
          const localHosp = JSON.parse(localStorage.getItem("lims_h3") || "{}");
          facilityName = localHosp.name || "";
        } catch (e) {}
      }

      // 1. Direct POST sync to bind Workstation & Facility Name
      try {
        await fetch(WEBHOOK_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "sync_device",
            keyHash: kHash,
            serialKey: sKey,
            deviceId: devId,
            deviceName: devName,
            clientName: facilityName,
            type: lic.type || "lifetime",
            expiresAt: lic.expiresAt || "lifetime"
          })
        });
        localStorage.removeItem("medlims_pending_sync");
      } catch (syncErr) {}

      // 2. GET verification fallback
      const getUrl = `${WEBHOOK_URL}?action=verify&keyHash=${encodeURIComponent(kHash)}&serialKey=${encodeURIComponent(sKey)}&deviceId=${encodeURIComponent(devId)}&deviceName=${encodeURIComponent(devName || "")}&clientName=${encodeURIComponent(facilityName || "")}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);

      const res = await fetch(getUrl, { signal: controller.signal });
      clearTimeout(timer);

      const json = await res.json();
      if (json && !json.success) {
        if (json.status === "banned" || json.status === "device_mismatch" || json.status === "expired") {
          return json.status;
        }
      }
      return "ok";
    } catch (e) {
      console.warn("[MedLIMS License Cloud] Offline notice:", e);
      return "ok";
    }
  };

  useEffect(() => {
    async function checkSavedLicense() {
      try {
        let savedLic = loadLicense();

        // Restore license from IndexedDB if localStorage was cleared
        if (!savedLic) {
          const dbLic = await dbGetLicense();
          if (dbLic) {
            savedLic = dbLic;
            saveLicense(dbLic);
          }
        }

        if (!savedLic) {
          setLicState("none");
          setShowKeyEntry(true);
          return;
        }

        const isSigValid = await verifyLicenseSig(savedLic);
        if (!isSigValid) {
          const serialPattern = /^[A-Z0-9]{2,6}(-[A-Z0-9]{2,6}){3,5}$/i;
          if (savedLic.serialKey && serialPattern.test(savedLic.serialKey)) {
            setLicData(savedLic);
            setLicState("valid");
            setShowKeyEntry(false);
            dbSaveLicense(savedLic);
            return;
          }
          setLicState("none");
          setShowKeyEntry(true);
          return;
        }

        const localStatus = licenseStatus(savedLic);
        if (localStatus === "expired") {
          setLicData(savedLic);
          setLicState("expired");
          return;
        }

        setLicData(savedLic);
        setLicState("valid");
        setShowKeyEntry(false);
        dbSaveLicense(savedLic);

        recheckSheet(savedLic).then((sheetStatus) => {
          if (["banned", "revoked", "disabled", "expired", "device_mismatch"].includes(sheetStatus)) {
            setLicState("expired");
          }
        });
      } catch (err) {
        console.warn("License check error fallback:", err);
        const savedLic = loadLicense();
        if (savedLic) {
          setLicData(savedLic);
          setLicState("valid");
          setShowKeyEntry(false);
        } else {
          setLicState("none");
          setShowKeyEntry(true);
        }
      }
    }

    checkSavedLicense();
  }, []);

  // Periodic heartbeat every 15 minutes
  useEffect(() => {
    if (licState !== "valid" || !licData) return;
    const interval = setInterval(async () => {
      try {
        const sheetStatus = await recheckSheet(licData);
        if (["banned", "revoked", "disabled", "expired", "device_mismatch"].includes(sheetStatus)) {
          setLicState("expired");
        }
      } catch (e) {}
    }, 15 * 60 * 1000);

    return () => clearInterval(interval);
  }, [licState, licData]);

  const handleActivated = () => {
    const savedLic = loadLicense();
    if (savedLic) dbSaveLicense(savedLic);
    setLicData(savedLic || { type: "lifetime" });
    setLicState("valid");
    setShowKeyEntry(false);
  };

  if (licState === "checking") {
    return (
      <div style={{ minHeight: "100vh", background: "#0d213a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Inter', sans-serif", fontSize: 14 }}>
        Verifying License…
      </div>
    );
  }

  if (licState === "none" || showKeyEntry) {
    return <SerialKeyGate onActivated={handleActivated} />;
  }

  if (licState === "expired") {
    return <LicenseExpiredGate licType={licData?.type} onReactivate={() => setShowKeyEntry(true)} />;
  }

  return <AppMain licData={licData} onSyncCloud={(hName) => recheckSheet(licData, hName)} />;
}

function AppMain({ licData, onSyncCloud }) {
  const [view, setView] = useState("dashboard");
  const [barcodeNav, setBarcodeNav] = useState(null);
  const [patients, setPatients] = useState([]);
  const [staff, setStaff] = useState([]);
  const [results, setResults] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [preDraft, setPreDraft] = useState(null);
  const [tests, setTests] = useState(null);
  const [hospital, setHospital] = useState({ name: "", facilityType: "Hospital", address: "", phone: "", logoUri: "", showLogoInPDF: true, setupDone: false });
  const [accounts, setAccounts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [switchModal, setSwitchModal] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [crossSectionPatientId, setCrossSectionPatientId] = useState("");

  const [previewPdfObj, setPreviewPdfObj] = useState(null);
  const [activeDialog, setActiveDialog] = useState(null);

  const curSection = view.startsWith("lab:") ? view.slice(4) : null;
  const secDef = curSection ? SECTIONS.find(s => s.id === curSection) : null;

  const changeView = (newView) => {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    startTransition(() => {
      setView(newView);
    });
  };

  useEffect(() => {
    async function loadDexieData() {
      const defaultAccounts = [{ id: uid(), username: "admin", password: "admin123", role: "Admin", name: "Administrator", createdAt: toInputDate() }];
      const defaultHospital = { name: "", facilityType: "Hospital", address: "", phone: "", logoUri: "", showLogoInPDF: true, setupDone: false };

      const data = await initDatabase(DEFAULT_TESTS, defaultAccounts, defaultHospital);
      setPatients(data.patients);
      setResults(data.results);
      setStaff(data.staff);
      setTests(data.tests);
      setHospital(data.hospital || defaultHospital);
      setAccounts(data.accounts);
      setDrafts(data.drafts || []);
      setLoaded(true);

      if (data.hospital && data.hospital.name && onSyncCloud) {
        onSyncCloud(data.hospital.name);
      }
    }

    loadDexieData();
  }, []);

  const sp = (v) => { setPatients(v); dbSavePatients(v); };
  const ss = (v) => { setStaff(v); dbSaveStaff(v); };
  const sr = (v) => { setResults(v); dbSaveResults(v); };
  const st = (v) => { setTests(v); dbSaveTests(v); };
  const sh = (v) => {
    setHospital(v);
    dbSaveHospital(v);
    if (v.name && onSyncCloud) onSyncCloud(v.name);
  };
  const sa = (v) => { setAccounts(v); dbSaveAccounts(v); };

  const addResult = (r) => {
    const updated = [r, ...results];
    setResults(updated);
    dbSaveSingleResult(r);
  };

  useEffect(() => {
    if (crossSectionPatientId) setCrossSectionPatientId("");
  }, [curSection]);

  const delResult = (id) => {
    setResults(results.filter((r) => r.id !== id));
    dbDeleteResult(id);
  };

  const editResult = (r) => {
    const updated = results.map((x) => (x.id === r.id ? r : x));
    setResults(updated);
    dbSaveSingleResult(r);
  };

  const handleSaveDraft = (draftObj) => {
    setDrafts((prev) => {
      const exists = prev.find((d) => d.id === draftObj.id);
      return exists ? prev.map((d) => (d.id === draftObj.id ? draftObj : d)) : [draftObj, ...prev];
    });
    dbSaveDraft(draftObj);
  };

  const handleDeleteDraft = (id) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    dbDeleteDraft(id);
  };

  const handleResumeDraft = (draftObj) => {
    setPreDraft(draftObj);
    changeView("lab:" + draftObj.section);
  };

  // Single PDF Preview & Print
  const handleTriggerPrint = async (resultObj) => {
    const pt = patients.find((p) => p.id === resultObj.patientId);

    setResults((prev) => {
      const updated = prev.map((r) => (r.id === resultObj.id ? { ...r, printed: true, printedAt: new Date().toISOString() } : r));
      const currentUpdated = updated.find((r) => r.id === resultObj.id);
      if (currentUpdated) dbSaveSingleResult(currentUpdated);
      return updated;
    });

    try {
      const { dataUri, pdfBlobUrl, filename } = await generateResultPDFDataUri(resultObj, pt, hospital, staff);
      setPreviewPdfObj({ dataUri, pdfBlobUrl, filename, resultObj, pt, batchResults: null });
    } catch (e) {
      console.error("Single PDF trigger error:", e);
      downloadResultAsPDF(resultObj, pt, hospital, false, staff);
    }
  };

  // Batch PDF Preview & Print
  const handleBatchPrint = async (itemsToPrint) => {
    if (!itemsToPrint || itemsToPrint.length === 0) return;

    const batchIds = new Set(itemsToPrint.map((r) => r.id));
    setResults((prev) => {
      const updated = prev.map((r) => (batchIds.has(r.id) ? { ...r, printed: true, printedAt: new Date().toISOString() } : r));
      updated.filter((r) => batchIds.has(r.id)).forEach((r) => dbSaveSingleResult(r));
      return updated;
    });

    try {
      const { dataUri, pdfBlobUrl, filename } = await generateBatchPDFDataUri(itemsToPrint, patients, hospital, staff);
      setPreviewPdfObj({ dataUri, pdfBlobUrl, filename, resultObj: null, pt: null, batchResults: itemsToPrint });
    } catch (e) {
      console.error("Batch PDF generation error:", e);
    }
  };

  const handleMinWindow = () => {
    if (window.electronAPI && window.electronAPI.minimize) {
      window.electronAPI.minimize();
    }
  };

  const handleMaxWindow = () => {
    if (window.electronAPI && window.electronAPI.maximize) {
      window.electronAPI.maximize();
    }
  };

  const handleCloseWindow = () => {
    if (window.electronAPI && window.electronAPI.close) {
      window.electronAPI.close();
    }
  };

  if (!loaded || !tests) return <div style={{ padding: 40, textAlign: "center", fontFamily: "'Inter', sans-serif", color: C.muted }}>Loading Enterprise LIMS Database…</div>;
  if (!hospital.setupDone) return <WelcomePage hospital={hospital} onSave={(h) => { const v = { ...h, setupDone: true }; sh(v); }}/>;
  if (!currentUser) return <LoginPage accounts={accounts} onLogin={setCurrentUser} hospital={hospital}/>;

  const isAdmin = currentUser?.role === "Admin";
  const navItems = [
    { id: "dashboard",    icon: "dashboard",    label: "Dashboard" },
    { id: "patients",     icon: "patients",     label: "Patients" },
    { id: "physicians",   icon: "physicians",   label: "Physicians" },
    { id: "personnel",    icon: "personnel",    label: "Personnel" },
    { id: "parameters",   icon: "parameters",   label: "Parameters" },
    { id: "templates",    icon: "templates",    label: "Templates" },
    { id: "reports",      icon: "reports",      label: "Reports" },
    { id: "summary",      icon: "summary",      label: "Summary" },
    { id: "barcode",      icon: "barcode",      label: "Barcode" },
    { id: "hospitalinfo", icon: "hospitalinfo", label: "Laboratory Info" },
    ...(isAdmin ? [{ id: "accounts", icon: "accounts", label: "User Accounts" }] : []),
  ];

  return (
    <div style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif", fontSize: 13, background: C.bg, width: "100vw", height: "100vh", display: "flex", flexDirection: "column", color: C.text, overflow: "hidden", margin: 0, padding: 0 }}>
      <style>{`
        input, select, textarea {
          -webkit-user-select: text !important;
          user-select: text !important;
          pointer-events: auto !important;
        }
        .header-drag-bar {
          -webkit-app-region: drag;
        }
        .header-no-drag {
          -webkit-app-region: no-drag;
        }
      `}</style>
      
      {/* ── 1. TOP HEADER BAR WITH CUSTOM WINDOW CONTROLS ── */}
      <header className="header-drag-bar" style={{ background: "#0d213a", color: "#fff", padding: "0 12px 0 20px", height: 52, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, boxShadow: "0 2px 8px rgba(0,0,0,0.2)", zIndex: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 34, height: 34, borderRadius: 8, background: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255,255,255,0.3)", padding: 2, overflow: "hidden" }}>
            <img src={hospital.logoUri || "/icons/icon.png"} alt="Logo" style={{ width: "100%", height: "100%", objectFit: "contain" }} onError={(e) => { e.target.src = "/icons/icon.png"; }} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: "0.02em", color: "#fff", lineHeight: 1.2 }}>
              {hospital.name || "CLINICAL LABORATORY"}
            </div>
            <div style={{ fontSize: 9.5, color: "#94a3b8", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600, marginTop: 1 }}>
              CLINICAL INFORMATION SYSTEM
            </div>
          </div>
        </div>

        <div className="header-no-drag" style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <HeaderClock />
          <div style={{ width: 1, height: 24, background: "rgba(255,255,255,0.15)" }} />
          
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 30, height: 34, borderRadius: "50%", background: "#2563eb", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 11 }}>
              {(currentUser.name || currentUser.username || "AD").slice(0, 2).toUpperCase()}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontWeight: 700, fontSize: 12.5, color: "#fff", lineHeight: 1.1 }}>{currentUser.name || "Administrator"}</span>
              <span style={{ fontSize: 10.5, color: "#93c5fd", fontWeight: 500, marginTop: 1 }}>{currentUser.role || "Admin"}</span>
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, marginLeft: 4 }}>
            <button onClick={() => setSwitchModal(true)} style={{ background: "rgba(255,255,255,0.12)", color: "#fff", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}>
              <Icon name="switch" size={13} color="#fff" /> Switch
            </button>
            <button onClick={() => setCurrentUser(null)} style={{ background: "#dc2626", color: "#fff", border: "none", borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}>
              <Icon name="logout" size={13} color="#fff" /> Exit
            </button>
          </div>

          {/* Custom Window Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: 2, marginLeft: 8, borderLeft: "1px solid rgba(255,255,255,0.15)", paddingLeft: 8 }}>
            <button
              onClick={handleMinWindow}
              style={{ width: 30, height: 30, border: "none", background: "transparent", color: "#94a3b8", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4 }}
              title="Minimize"
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; }}
            >
              −
            </button>
            <button
              onClick={handleMaxWindow}
              style={{ width: 30, height: 30, border: "none", background: "transparent", color: "#94a3b8", cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4 }}
              title="Maximize / Restore"
              onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; }}
            >
              ❐
            </button>
            <button
              onClick={handleCloseWindow}
              style={{ width: 30, height: 30, border: "none", background: "transparent", color: "#94a3b8", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4 }}
              title="Close App"
              onMouseEnter={(e) => { e.currentTarget.style.background = "#dc2626"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; }}
            >
              ✕
            </button>
          </div>
        </div>
      </header>

      {/* ── 2. SIDEBAR & MAIN BODY ── */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
        
        {/* Sidebar */}
        <aside style={{ width: 220, background: "#0b1d33", display: "flex", flexDirection: "column", padding: "16px 12px", borderRight: "1px solid rgba(255,255,255,0.06)", flexShrink: 0 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.08em", padding: "0 10px 12px 10px" }}>
            CORE MODULES
          </div>
          
          <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, overflowY: "auto" }}>
            {navItems.map((n) => {
              const active = view === n.id || (n.id === "dashboard" && curSection !== null);
              return (
                <button
                  key={n.id}
                  onClick={() => {
                    if (n.id === "dashboard") setPreDraft(null);
                    changeView(n.id);
                  }}
                  style={{
                    width: "100%",
                    background: active ? "#2563eb" : "transparent",
                    border: "none",
                    borderRadius: 8,
                    color: active ? "#ffffff" : "#94a3b8",
                    padding: "10px 14px",
                    cursor: "pointer",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    fontSize: 13,
                    fontWeight: active ? 700 : 500,
                    transition: "all .15s ease-in-out"
                  }}
                >
                  <Icon name={n.icon} size={18} color={active ? "#ffffff" : "#94a3b8"} />
                  <span>{n.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Content View Area */}
        <main style={{ flex: 1, padding: 24, overflowY: "auto", background: C.bg }}>
          {view === "dashboard" && (
            <DashboardView
              results={results}
              patients={patients}
              drafts={drafts}
              sections={SECTIONS}
              onNav={(v) => { setPreDraft(null); changeView(v); }}
              onPrint={handleTriggerPrint}
              onBatchPrint={handleBatchPrint}
              onResumeDraft={handleResumeDraft}
              onShowDialog={(dialogObj) => setActiveDialog(dialogObj)}
            />
          )}
          {curSection && (
            <LabEntry
              key={curSection + (preDraft?.id || "")}
              section={curSection}
              secDef={secDef}
              tests={tests}
              patients={patients}
              staff={staff}
              results={results}
              hospital={hospital}
              onSave={addResult}
              onPrint={handleTriggerPrint}
              onSwitchSection={(v, pId) => { if (pId) setCrossSectionPatientId(pId); setPreDraft(null); changeView(v); }}
              preSelectedTests={barcodeNav?.section === curSection ? barcodeNav.testIds : null}
              prePatientId={barcodeNav?.section === curSection ? barcodeNav.patientId : crossSectionPatientId}
              preDraft={preDraft}
              onSaveDraft={handleSaveDraft}
              onDeleteDraft={handleDeleteDraft}
              onShowDialog={(dialogObj) => setActiveDialog(dialogObj)}
            />
          )}
          {view === "reports" && <ReportsView results={results} patients={patients} staff={staff} hospital={hospital} onPrint={handleTriggerPrint} onBatchPrint={handleBatchPrint} onDelete={delResult} onEdit={editResult} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "patients" && <PatientsView data={patients} onSave={sp} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "physicians" && <PhysiciansView results={results} patients={patients} staff={staff} hospital={hospital} onPrint={handleTriggerPrint} onBatchPrint={handleBatchPrint} onShowDialog={(d) => setActiveDialog(d)} db={db} />}
          {view === "personnel" && <PersonnelView data={staff} onSave={ss} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "parameters" && <ParametersView tests={tests} onSave={st} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "templates" && <TemplatesView sections={SECTIONS} hospital={hospital} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "summary" && <SummaryView results={results} patients={patients} hospital={hospital}/>}
          {view === "hospitalinfo" && <HospitalView data={hospital} onSave={sh} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "accounts" && <AccountsView accounts={accounts} onSave={sa} onShowDialog={(d) => setActiveDialog(d)}/>}
          {view === "barcode" && <BarcodeView patients={patients} tests={tests} sections={SECTIONS} onNav={(v, bNav) => { if (bNav) setBarcodeNav(bNav); changeView(v); }} onShowDialog={(d) => setActiveDialog(d)}/>}
        </main>
      </div>

      {switchModal && <SwitchProfileModal accounts={accounts} currentUser={currentUser} onSwitch={(u) => { setCurrentUser(u); setSwitchModal(false); }} onClose={() => setSwitchModal(false)}/>}

      {previewPdfObj && (
        <PDFPreviewModal
          pdfDataUri={previewPdfObj.dataUri}
          pdfBlobUrl={previewPdfObj.pdfBlobUrl}
          filename={previewPdfObj.filename}
          onClose={() => setPreviewPdfObj(null)}
        />
      )}

      {/* Non-Blocking Custom Dialog Modal */}
      {activeDialog && (
        <DialogModal
          dialog={activeDialog}
          onClose={() => setActiveDialog(null)}
        />
      )}
    </div>
  );
}

function HeaderClock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ textAlign: "right" }}>
      <div style={{ fontSize: 12.5, fontWeight: 700, fontVariantNumeric: "tabular-nums", letterSpacing: ".02em", color: "#fff", lineHeight: 1.1 }}>
        {time.toLocaleTimeString("en-US", { hour12: false })}
      </div>
      <div style={{ fontSize: 9.5, color: "#94a3b8", marginTop: 2, fontWeight: 500 }}>
        {time.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
      </div>
    </div>
  );
}
