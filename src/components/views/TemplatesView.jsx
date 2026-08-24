import React, { useState, useRef, useEffect } from "react";
import { C, Btn, inp, Field, Card, uid } from "../../utils/helpers.jsx";
import { SECTIONS, PRESET_COLORS, getTemplate, saveTemplates, _templates, DEFAULT_SIGS, defaultBlocks } from "../../constants/data.js";

const FONT_SIZES = [6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 36, 48];

export function TemplatesView({ sections = [], hospital = {} }) {
  const [editSec, setEditSec] = useState(null);
  const [editLabel, setEditLabel] = useState("");

  if (editSec !== null) {
    return (
      <TemplateEditorModule
        sectionId={editSec || null}
        sectionLabel={editLabel}
        hospital={hospital}
        onBack={() => setEditSec(null)}
      />
    );
  }

  return (
    <TemplatePicker
      sections={sections}
      onSelect={(id, label) => {
        setEditSec(id === null ? "_master" : id);
        setEditLabel(label);
      }}
    />
  );
}

function TemplatePicker({ sections, onSelect }) {
  const [tpls, setTpls] = useState(() => ({ ..._templates }));

  useEffect(() => {
    const id = setInterval(() => setTpls({ ..._templates }), 500);
    return () => clearInterval(id);
  }, []);

  const deptTpl = tpls.lab || {};

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div>
        <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>Result Templates</div>
        <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>
          Customize colors, fonts, positions, signatories, custom texts, and watermark images per section
        </div>
      </div>

      <div
        style={{
          background: C.accent + "0a",
          border: `1.5px solid ${C.accent}30`,
          borderRadius: 12,
          padding: "16px 18px",
          cursor: "pointer",
          transition: "all .15s",
        }}
        onClick={() => onSelect(null, "Master Template")}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: C.accent + "20", display: "flex", alignItems: "center", justifyContent: "center", color: C.accent, fontWeight: 900, fontSize: 14 }}>
            M
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: 14, color: C.accent }}>Master Template</div>
            <div style={{ fontSize: 11, color: C.muted }}>Default base template for all laboratory sections</div>
          </div>
          {deptTpl._master && (
            <span style={{ background: C.accent + "15", color: C.accent, padding: "2px 8px", borderRadius: 99, fontSize: 9, fontWeight: 700 }}>
              Customized
            </span>
          )}
        </div>
      </div>

      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: ".07em" }}>
        Section Specific Templates
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        {sections.map((s) => {
          const t = deptTpl[s.id];
          const col = t?.sectionColor || s.color;
          return (
            <div
              key={s.id}
              onClick={() => onSelect(s.id, s.label)}
              style={{
                background: "#fff",
                border: `1.5px solid ${t ? col + "50" : C.border}`,
                borderRadius: 9,
                padding: "12px 14px",
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: col }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{s.label}</span>
              </div>
              {t ? (
                <div style={{ fontSize: 10, color: col, marginTop: 3, fontWeight: 600 }}>Customized</div>
              ) : (
                <div style={{ fontSize: 10, color: C.faint, marginTop: 3 }}>Uses master base</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TemplateEditorModule({ sectionId, sectionLabel, hospital = {}, onBack }) {
  const [flash, setFlash] = useState(false);
  const tplKey = sectionId || "_master";
  const sLabel = sectionLabel || (tplKey === "_master" ? "Master Template" : tplKey);
  const sec = SECTIONS.find((s) => s.id === sectionId);
  const saved = (_templates.lab || {})[tplKey] || {};

  // Check facility classification
  const isHospital = (hospital?.facilityType || "Hospital") === "Hospital";

  const defaultColor = sec?.color || C.accent;
  const [sectionColor, setSectionColor] = useState(saved.sectionColor || defaultColor);

  const defs = defaultBlocks(sLabel);
  const initBlock = (key) => ({ ...defs[key], ...(saved.blocks?.[key] || {}) });
  const [blocks, setBlocks] = useState({
    clinicHeader: initBlock("clinicHeader"),
    deptLabel: initBlock("deptLabel"),
    addressLine: initBlock("addressLine"),
    phoneLine: initBlock("phoneLine"),
    reportTitle: initBlock("reportTitle"),
    patientInfo: initBlock("patientInfo"),
    resultsTable: initBlock("resultsTable"),
    signatures: initBlock("signatures"),
  });
  const updateBlock = (key, u) => setBlocks((prev) => ({ ...prev, [key]: { ...prev[key], ...u } }));

  const [clinicName, setClinicName] = useState(saved.clinicName || "");
  const [deptNameOvr, setDeptNameOvr] = useState(saved.deptName || "Laboratory Department");
  const [addressOvr, setAddressOvr] = useState(saved.address || "");
  const [phoneOvr, setPhoneOvr] = useState(saved.phone || "");
  const [showAddress, setShowAddress] = useState(saved.showAddress !== false);
  const [showPhone, setShowPhone] = useState(saved.showPhone !== false);
  const [reportTitleVal, setReportTitleVal] = useState(saved.reportTitle || blocks.reportTitle.text || (sLabel.toUpperCase() + " REPORT"));

  const allPF = [
    { id: "name", label: "Patient Name" },
    { id: "age_sex", label: "Age / Sex" },
    { id: "dob", label: "Date of Birth" },
    { id: "date_time", label: "Date & Time" },
    ...(isHospital ? [{ id: "ward", label: "Ward" }] : []),
    { id: "physician", label: "Physician" },
    { id: "patient_id", label: "Patient ID" },
  ];
  const [patientFields, setPatientFields] = useState(saved.patientFields || ["name", "age_sex", "dob", "date_time", ...(isHospital ? ["ward"] : []), "physician"]);

  // Signatures Array
  const sanitizeSigs = (sigList) => {
    const list = Array.isArray(sigList) && sigList.length > 0 ? sigList : DEFAULT_SIGS.lab;
    const N = list.length;
    return list.map((s, i) => {
      const calcX = Math.round(((i + 0.5) / N) * 100);
      return { ...s, label: "", x: calcX, y: s.y || 300 };
    });
  };
  const [sigs, setSigs] = useState(() => sanitizeSigs(saved.signatures || DEFAULT_SIGS.lab));

  // Floating Images & Text
  const [floatImages, setFloatImages] = useState((saved.floatImages || []).map((i) => ({ behindText: false, ...i })));
  const [floatTexts, setFloatTexts] = useState(saved.floatTexts || []);
  const [selImg, setSelImg] = useState(null);
  const [selTxt, setSelTxt] = useState(null);
  const [selSig, setSelSig] = useState(null);
  const floatFileRef = useRef(null);

  // History Stack
  const historyRef = useRef([]);
  const historyIdxRef = useRef(-1);
  const [history, setHistory] = useState([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const getSnapshot = () => ({
    sectionColor,
    blocks,
    clinicName,
    deptNameOvr,
    addressOvr,
    phoneOvr,
    showAddress,
    showPhone,
    reportTitleVal,
    patientFields,
    sigs: sanitizeSigs(sigs),
    floatImages,
    floatTexts
  });

  const restoreSnapshot = (snap) => {
    if (!snap) return;
    if (snap.sectionColor) setSectionColor(snap.sectionColor);
    if (snap.blocks) setBlocks(snap.blocks);
    if (snap.clinicName !== undefined) setClinicName(snap.clinicName);
    if (snap.deptNameOvr !== undefined) setDeptNameOvr(snap.deptNameOvr);
    if (snap.addressOvr !== undefined) setAddressOvr(snap.addressOvr);
    if (snap.phoneOvr !== undefined) setPhoneOvr(snap.phoneOvr);
    if (snap.showAddress !== undefined) setShowAddress(snap.showAddress);
    if (snap.showPhone !== undefined) setShowPhone(snap.showPhone);
    if (snap.reportTitleVal !== undefined) setReportTitleVal(snap.reportTitleVal);
    if (snap.patientFields) setPatientFields(snap.patientFields);
    if (snap.sigs) setSigs(sanitizeSigs(snap.sigs));
    if (snap.floatImages) setFloatImages(snap.floatImages);
    if (snap.floatTexts) setFloatTexts(snap.floatTexts);
  };

  const pushSnapshot = (customSnap = null) => {
    const snap = customSnap || getSnapshot();
    const str = JSON.stringify(snap);
    const sliced = historyRef.current.slice(0, historyIdxRef.current + 1);

    if (sliced.length > 0 && sliced[sliced.length - 1] === str) {
      return;
    }

    sliced.push(str);
    if (sliced.length > 50) sliced.shift();

    historyRef.current = sliced;
    historyIdxRef.current = sliced.length - 1;
    setHistory([...sliced]);
    setHistoryIdx(sliced.length - 1);
  };

  const handleUndo = () => {
    if (historyIdxRef.current > 0) {
      const nextIdx = historyIdxRef.current - 1;
      historyIdxRef.current = nextIdx;
      setHistoryIdx(nextIdx);
      const prevSnap = JSON.parse(historyRef.current[nextIdx]);
      restoreSnapshot(prevSnap);
    }
  };

  const handleRedo = () => {
    if (historyIdxRef.current < historyRef.current.length - 1) {
      const nextIdx = historyIdxRef.current + 1;
      historyIdxRef.current = nextIdx;
      setHistoryIdx(nextIdx);
      const nextSnap = JSON.parse(historyRef.current[nextIdx]);
      restoreSnapshot(nextSnap);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (historyRef.current.length === 0) {
      pushSnapshot();
    }
  }, []);

  // Dragging State
  const [drag, setDrag] = useState(null);
  const [selBlock, setSelBlock] = useState(null);
  const animFrameRef = useRef(null);

  useEffect(() => {
    if (!drag) return;
    const onMove = (e) => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = requestAnimationFrame(() => {
        const dy = e.clientY - drag.startY;
        const dx = e.clientX - drag.startX;

        if (drag.type === "block") {
          updateBlock(drag.id, { y: Math.max(0, Math.min(650, drag.origY + dy)) });
        } else if (drag.type === "sigGroup") {
          const newY = Math.max(100, Math.min(650, drag.origY + dy));
          updateBlock("signatures", { y: newY });
        } else if (drag.type === "img") {
          setFloatImages((p) => p.map((i) => (i.id === drag.id ? { ...i, x: Math.max(0, drag.origX + dx), y: Math.max(0, drag.origY + dy) } : i)));
        } else if (drag.type === "txt") {
          setFloatTexts((p) => p.map((t) => (t.id === drag.id ? { ...t, x: Math.max(0, drag.origX + dx), y: Math.max(0, drag.origY + dy) } : t)));
        }
      });
    };

    const onUp = () => {
      setDrag(null);
      pushSnapshot();
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [drag]);

  const handleFloatImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const id = "fi_" + uid();
      const updatedImgs = [...floatImages, { id, src: ev.target.result, x: 30, y: 30 + Math.random() * 50, width: 120, height: 60, opacity: 1, behindText: false, label: file.name.replace(/\.[^.]+$/, "") }];
      setFloatImages(updatedImgs);
      setSelImg(id);
      pushSnapshot({ ...getSnapshot(), floatImages: updatedImgs });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const deleteFloatImg = (id) => {
    const updated = floatImages.filter((i) => i.id !== id);
    setFloatImages(updated);
    if (selImg === id) setSelImg(null);
    pushSnapshot({ ...getSnapshot(), floatImages: updated });
  };

  const updateFloatImg = (id, u) => {
    const updated = floatImages.map((i) => (i.id === id ? { ...i, ...u } : i));
    setFloatImages(updated);
  };

  const save = () => {
    const updated = JSON.parse(JSON.stringify(_templates));
    if (!updated.lab) updated.lab = {};

    const cleanSigs = sanitizeSigs(sigs);

    const tplData = {
      clinicName,
      deptName: deptNameOvr,
      address: addressOvr,
      phone: phoneOvr,
      showAddress,
      showPhone,
      reportTitle: reportTitleVal,
      sectionColor,
      blocks,
      signatures: cleanSigs,
      patientFields,
      floatImages,
      floatTexts,
      updatedAt: new Date().toISOString(),
    };

    updated.lab[tplKey] = tplData;

    if (tplKey === "_master") {
      SECTIONS.forEach((sec) => {
        const secId = sec.id;
        const secLabel = sec.label;
        const existingSec = updated.lab[secId] || {};
        const secColor = existingSec.sectionColor || sectionColor;
        const secTitle = `${secLabel.toUpperCase()} REPORT`;

        updated.lab[secId] = {
          ...tplData,
          reportTitle: secTitle,
          sectionColor: secColor,
          updatedAt: tplData.updatedAt
        };
      });
    }

    saveTemplates(updated);
    setFlash(true);
    setTimeout(() => setFlash(false), 2000);
  };

  const reset = () => {
    const d = defaultBlocks(sLabel);
    const freshSigs = sanitizeSigs(JSON.parse(JSON.stringify(DEFAULT_SIGS.lab)));
    setBlocks({ clinicHeader: d.clinicHeader, deptLabel: d.deptLabel, addressLine: d.addressLine, phoneLine: d.phoneLine, reportTitle: d.reportTitle, patientInfo: d.patientInfo, resultsTable: d.resultsTable, signatures: d.signatures });
    setClinicName(""); setDeptNameOvr("Laboratory Department"); setAddressOvr(""); setPhoneOvr("");
    setShowAddress(true); setShowPhone(true); setReportTitleVal(sLabel.toUpperCase() + " REPORT");
    setSectionColor(defaultColor); setSigs(freshSigs);
    setPatientFields(["name", "age_sex", "dob", "date_time", ...(isHospital ? ["ward"] : []), "physician"]);
    setFloatImages([]); setFloatTexts([]); setSelBlock(null); setSelImg(null); setSelTxt(null); setSelSig(null);
    pushSnapshot({
      sectionColor: defaultColor,
      blocks: { clinicHeader: d.clinicHeader, deptLabel: d.deptLabel, addressLine: d.addressLine, phoneLine: d.phoneLine, reportTitle: d.reportTitle, patientInfo: d.patientInfo, resultsTable: d.resultsTable, signatures: d.signatures },
      clinicName: "",
      deptNameOvr: "Laboratory Department",
      addressOvr: "",
      phoneOvr: "",
      showAddress: true,
      showPhone: true,
      reportTitleVal: sLabel.toUpperCase() + " REPORT",
      patientFields: ["name", "age_sex", "dob", "date_time", ...(isHospital ? ["ward"] : []), "physician"],
      sigs: freshSigs,
      floatImages: [],
      floatTexts: []
    });
  };

  const hexToRgb = (hex) => {
    if (!hex || hex[0] !== "#") return [0, 0, 0];
    return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  };
  const sc = hexToRgb(sectionColor);

  const BlockSettings = ({ bKey, label, block }) => {
    const hasAlignColor = ["clinicHeader", "deptLabel", "addressLine", "phoneLine", "reportTitle"].includes(bKey);
    const isResultsTable = bKey === "resultsTable";

    return (
      <div style={{ padding: 10, background: C.surface, borderRadius: 6, border: `1px solid ${C.border}`, marginBottom: 6 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <span style={{ fontWeight: 700, fontSize: 11, color: C.text }}>{label}</span>
          <span style={{ fontSize: 9, color: C.faint }}>Y: {Math.round(block.y)}px</span>
        </div>
        
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 600, color: C.muted }}>Font:</span>
            <select
              value={block.fontSize || 12}
              onChange={(e) => {
                const updatedBlocks = { ...blocks, [bKey]: { ...block, fontSize: parseInt(e.target.value, 10) } };
                setBlocks(updatedBlocks);
                pushSnapshot({ ...getSnapshot(), blocks: updatedBlocks });
              }}
              style={inp({ width: 68, height: 26, fontSize: 11, fontWeight: 700, padding: "0 4px" })}
            >
              {FONT_SIZES.map((sz) => (
                <option key={sz} value={sz}>{sz} pt</option>
              ))}
            </select>
          </div>

          {hasAlignColor && (
            <>
              <button onClick={() => {
                const updatedBlocks = { ...blocks, [bKey]: { ...block, bold: !block.bold } };
                setBlocks(updatedBlocks);
                pushSnapshot({ ...getSnapshot(), blocks: updatedBlocks });
              }} style={{ width: 24, height: 26, border: `1px solid ${C.border}`, borderRadius: 4, fontWeight: 900, fontSize: 11, background: block.bold ? C.accentLight : "#fff", cursor: "pointer", color: C.text }}>B</button>
              <label style={{ position: "relative", width: 24, height: 26, border: `1px solid ${C.border}`, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", background: "#fff" }}>
                <span style={{ fontSize: 12, fontWeight: 900, color: block.color || "#000" }}>A</span>
                <input type="color" value={block.color || "#000000"} onChange={(e) => {
                  const updatedBlocks = { ...blocks, [bKey]: { ...block, color: e.target.value } };
                  setBlocks(updatedBlocks);
                  pushSnapshot({ ...getSnapshot(), blocks: updatedBlocks });
                }} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
              </label>
            </>
          )}
        </div>

        {isResultsTable && (
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10, color: C.muted, fontWeight: 600 }}>
              <span>Table Row Spacing:</span>
              <span style={{ fontFamily: "monospace", color: C.accent, fontWeight: 700 }}>{block.rowSpacing || 1.4}</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.1"
              value={block.rowSpacing || 1.4}
              onChange={(e) => {
                const val = parseFloat(e.target.value);
                setBlocks({ ...blocks, resultsTable: { ...block, rowSpacing: val } });
              }}
              onMouseUp={() => pushSnapshot()}
              style={{ width: "100%", accentColor: sectionColor }}
            />
          </div>
        )}

        <input type="range" min={0} max={650} value={Math.min(block.y, 650)} onChange={(e) => {
          const updatedBlocks = { ...blocks, [bKey]: { ...block, y: parseInt(e.target.value) } };
          setBlocks(updatedBlocks);
        }} onMouseUp={() => pushSnapshot()} style={{ width: "100%", marginTop: 6, accentColor: sectionColor }} />
      </div>
    );
  };

  const PBlock = ({ bKey, children }) => {
    const b = blocks[bKey];
    const isSel = selBlock === bKey;
    return (
      <div
        onMouseDown={(e) => {
          if (e.target.dataset?.noDrag) return;
          e.preventDefault();
          setSelBlock(bKey);
          setSelImg(null);
          setSelTxt(null);
          setSelSig(null);
          setDrag({ type: "block", id: bKey, startY: e.clientY, origY: b.y });
        }}
        onClick={(e) => {
          e.stopPropagation();
          setSelBlock(bKey);
          setSelImg(null);
          setSelTxt(null);
          setSelSig(null);
        }}
        style={{
          position: "absolute",
          left: 30,
          right: 30,
          top: b.y,
          cursor: drag?.id === bKey ? "grabbing" : "grab",
          border: isSel ? "1.5px dashed " + sectionColor : "1.5px dashed transparent",
          borderRadius: 3,
          padding: "2px 4px",
          background: isSel ? "rgba(37,99,235,.03)" : "transparent",
          zIndex: isSel ? 5 : 2,
          userSelect: "none",
        }}
      >
        {children}
      </div>
    );
  };

  const sigGroupFontSize = blocks.signatures.fontSize || 8;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button onClick={onBack} style={{ ...Btn("ghost"), fontSize: 12 }}>← Back</button>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontWeight: 800, fontSize: 15, color: C.text }}>{sLabel} — Template Editor</div>
          
          <div style={{ display: "flex", gap: 4 }}>
            <button
              onClick={handleUndo}
              disabled={historyIdx <= 0}
              style={Btn("ghost", { height: 28, padding: "0 10px", fontSize: 11, opacity: historyIdx <= 0 ? 0.4 : 1 })}
              title="Undo (Ctrl + Z)"
            >
              ↩ Undo
            </button>
            <button
              onClick={handleRedo}
              disabled={historyIdx >= history.length - 1}
              style={Btn("ghost", { height: 28, padding: "0 10px", fontSize: 11, opacity: historyIdx >= history.length - 1 ? 0.4 : 1 })}
              title="Redo (Ctrl + Y)"
            >
              ↪ Redo
            </button>
          </div>
        </div>

        <button onClick={reset} style={{ padding: "5px 12px", border: `1px solid ${C.border}`, background: "#fff", borderRadius: 6, color: C.muted, fontWeight: 600, fontSize: 11, cursor: "pointer" }}>
          Reset Defaults
        </button>
        <button onClick={save} style={{ padding: "5px 16px", background: sectionColor, border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
          {flash ? "✓ Saved" : "Save Template"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "310px 1fr", gap: 12, alignItems: "start" }}>
        {/* LEFT CONTROL PANEL */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "calc(100vh - 140px)", overflowY: "auto", overflowX: "hidden", paddingRight: 4 }}>
          
          {/* Color Wheel & Hex Picker */}
          <div style={{ background: C.card, borderRadius: 10, border: `1px solid ${C.border}`, padding: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: C.text, marginBottom: 8 }}>Section Color & Theme</div>
            
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <input type="color" value={sectionColor} onChange={(e) => {
                setSectionColor(e.target.value);
                pushSnapshot({ ...getSnapshot(), sectionColor: e.target.value });
              }} style={{ width: 36, height: 32, border: `1px solid ${C.border}`, borderRadius: 6, cursor: "pointer", background: "#fff", padding: 2 }} title="Choose Custom Color Wheel" />
              <input type="text" value={sectionColor} onChange={(e) => {
                setSectionColor(e.target.value);
                pushSnapshot({ ...getSnapshot(), sectionColor: e.target.value });
              }} placeholder="#2563EB" style={inp({ flex: 1, height: 32, fontSize: 12, fontWeight: 700, fontFamily: "monospace" })} />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(9,1fr)", gap: 3 }}>
              {PRESET_COLORS.map((c) => (
                <div
                  key={c}
                  onClick={() => {
                    setSectionColor(c);
                    pushSnapshot({ ...getSnapshot(), sectionColor: c });
                  }}
                  style={{
                    width: "100%",
                    paddingBottom: "100%",
                    borderRadius: 4,
                    background: c,
                    cursor: "pointer",
                    border: sectionColor === c ? "2.5px solid #111" : "2px solid transparent",
                    boxSizing: "border-box"
                  }}
                  title={c}
                />
              ))}
            </div>
          </div>

          {/* Add Custom Text & Upload Photo Buttons */}
          <div style={{ background: C.card, borderRadius: 10, border: `1px solid ${C.border}`, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: C.text }}>Custom Text & Floating Images</div>
            <input ref={floatFileRef} type="file" accept="image/*" onChange={handleFloatImageUpload} style={{ display: "none" }} />
            
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => {
                const updatedTxts = [...floatTexts, { id: "ft_" + uid(), text: "Custom Label", x: 40, y: 110, fontSize: 11, bold: false, color: "#000000" }];
                setFloatTexts(updatedTxts);
                pushSnapshot({ ...getSnapshot(), floatTexts: updatedTxts });
              }} style={{ flex: 1, fontSize: 11, color: C.accent, background: C.accentLight, border: `1px solid ${C.accentMid}`, borderRadius: 6, padding: "6px 0", cursor: "pointer", fontWeight: 700 }}>
                + Add Custom Text
              </button>
              <button onClick={() => floatFileRef.current?.click()} style={{ flex: 1, fontSize: 11, color: "#0d9488", background: "#f0fdf4", border: "1px solid #99f6e4", borderRadius: 6, padding: "6px 0", cursor: "pointer", fontWeight: 700 }}>
                + Upload Photo
              </button>
            </div>

            {floatTexts.map((ft) => (
              <div key={ft.id} onClick={() => { setSelTxt(ft.id); setSelImg(null); setSelBlock(null); setSelSig(null); }} style={{ padding: 6, background: selTxt === ft.id ? C.accentLight : C.surface, borderRadius: 6, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <input value={ft.text} onChange={(e) => {
                    const val = e.target.value;
                    const updated = floatTexts.map((t) => (t.id === ft.id ? { ...t, text: val } : t));
                    setFloatTexts(updated);
                  }} onBlur={() => pushSnapshot()} style={inp({ flex: 1, height: 26, fontSize: 11 })} />
                  <button onClick={() => {
                    const updated = floatTexts.filter((t) => t.id !== ft.id);
                    setFloatTexts(updated);
                    pushSnapshot({ ...getSnapshot(), floatTexts: updated });
                  }} style={{ background: "none", border: "none", color: C.danger, cursor: "pointer", fontSize: 14, fontWeight: 700 }}>×</button>
                </div>
                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <select value={ft.fontSize || 11} onChange={(e) => {
                    const sz = parseInt(e.target.value, 10);
                    const updated = floatTexts.map((t) => (t.id === ft.id ? { ...t, fontSize: sz } : t));
                    setFloatTexts(updated);
                    pushSnapshot({ ...getSnapshot(), floatTexts: updated });
                  }} style={inp({ width: 60, height: 24, fontSize: 10 })}>
                    {FONT_SIZES.map((sz) => <option key={sz} value={sz}>{sz} pt</option>)}
                  </select>
                  <input type="color" value={ft.color || "#000000"} onChange={(e) => {
                    const col = e.target.value;
                    const updated = floatTexts.map((t) => (t.id === ft.id ? { ...t, color: col } : t));
                    setFloatTexts(updated);
                    pushSnapshot({ ...getSnapshot(), floatTexts: updated });
                  }} style={{ width: 22, height: 22, border: `1px solid ${C.border}`, borderRadius: 3, cursor: "pointer" }} />
                  <button onClick={() => {
                    const updated = floatTexts.map((t) => (t.id === ft.id ? { ...t, bold: !t.bold } : t));
                    setFloatTexts(updated);
                    pushSnapshot({ ...getSnapshot(), floatTexts: updated });
                  }} style={{ width: 22, height: 22, border: `1px solid ${C.border}`, borderRadius: 3, fontWeight: 900, fontSize: 10, background: ft.bold ? C.accentLight : "#fff" }}>B</button>
                </div>
              </div>
            ))}

            {floatImages.map((img) => (
              <div key={img.id} onClick={() => { setSelImg(img.id); setSelTxt(null); setSelBlock(null); setSelSig(null); }} style={{ padding: 6, background: selImg === img.id ? "#f5f3ff" : C.surface, borderRadius: 6, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <img src={img.src} style={{ width: 24, height: 18, objectFit: "contain", borderRadius: 3, border: `1px solid ${C.border}` }} alt="" />
                  <span style={{ flex: 1, fontSize: 11, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{img.label || "Image"}</span>
                  <button onClick={() => deleteFloatImg(img.id)} style={{ background: "none", border: "none", color: C.danger, cursor: "pointer", fontSize: 14, fontWeight: 700 }}>×</button>
                </div>
                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                  <span style={{ fontSize: 9, color: C.muted }}>Opacity:</span>
                  <input type="range" min="0.1" max="1" step="0.05" value={img.opacity ?? 1} onChange={(e) => { updateFloatImg(img.id, { opacity: parseFloat(e.target.value) }); }} onMouseUp={() => pushSnapshot()} style={{ flex: 1, accentColor: "#7c3aed" }} />
                </div>
              </div>
            ))}
          </div>

          {/* Block Controls */}
          <div style={{ background: C.card, borderRadius: 10, border: `1px solid ${C.border}`, padding: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: C.text, marginBottom: 6 }}>Content Block Controls</div>
            <BlockSettings bKey="clinicHeader" label="Clinic Name" block={blocks.clinicHeader} />
            <BlockSettings bKey="deptLabel" label="Department Label" block={blocks.deptLabel} />
            {showAddress && <BlockSettings bKey="addressLine" label="Address" block={blocks.addressLine} />}
            {showPhone && <BlockSettings bKey="phoneLine" label="Phone" block={blocks.phoneLine} />}
            <BlockSettings bKey="reportTitle" label="Report Title" block={blocks.reportTitle} />
            <BlockSettings bKey="patientInfo" label="Patient Info Table" block={blocks.patientInfo} />
            <BlockSettings bKey="resultsTable" label="Results Table" block={blocks.resultsTable} />
            <BlockSettings bKey="signatures" label="Grouped Signatures Block" block={blocks.signatures} />
          </div>

          {/* Signatories List Controls */}
          <div style={{ background: C.card, borderRadius: 10, border: `1px solid ${C.border}`, padding: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: C.text, marginBottom: 6 }}>Signatories in Block ({sigs.length})</div>
            {sigs.map((s, i) => {
              const sigId = s.id || `sig_${i}`;
              return (
                <div key={sigId} onClick={() => { setSelSig(sigId); setSelBlock("signatures"); setSelTxt(null); setSelImg(null); }} style={{ padding: 8, background: selSig === sigId ? C.accentLight : C.surface, borderRadius: 6, border: `1px solid ${C.border}`, marginBottom: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                    <input value={s.role || ""} onChange={(e) => {
                      const n = [...sigs]; n[i] = { ...n[i], role: e.target.value }; setSigs(n);
                    }} onBlur={() => pushSnapshot()} placeholder="Role Title" style={inp({ flex: 1, height: 26, fontSize: 11, fontWeight: 700 })} />
                    <input value={s.field || ""} onChange={(e) => {
                      const n = [...sigs]; n[i] = { ...n[i], field: e.target.value }; setSigs(n);
                    }} onBlur={() => pushSnapshot()} placeholder="field" style={inp({ width: 75, height: 26, fontSize: 9, fontFamily: "monospace" })} />
                    <button onClick={() => {
                      const updated = sanitizeSigs(sigs.filter((_, j) => j !== i));
                      setSigs(updated);
                      pushSnapshot({ ...getSnapshot(), sigs: updated });
                    }} style={{ background: "none", border: "none", color: C.danger, cursor: "pointer", fontSize: 14, fontWeight: 700 }}>✕</button>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <label style={{ fontSize: 9, color: C.muted, display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}>
                      <input type="checkbox" checked={s.showLic !== false} onChange={(e) => {
                        const n = [...sigs]; n[i] = { ...n[i], showLic: e.target.checked };
                        setSigs(n);
                        pushSnapshot({ ...getSnapshot(), sigs: n });
                      }} /> Lic No.
                    </label>
                  </div>
                </div>
              );
            })}
            <button onClick={() => {
              const updated = sanitizeSigs([...sigs, { id: "sig_" + uid(), label: "", role: "Validator / QC", field: "validatedBy", showLic: true, y: 300, fontSize: 8 }]);
              setSigs(updated);
              pushSnapshot({ ...getSnapshot(), sigs: updated });
            }} style={{ fontSize: 11, color: C.accent, background: C.accentLight, border: `1px dashed ${C.accentMid}`, borderRadius: 6, padding: "6px 0", cursor: "pointer", fontWeight: 700, width: "100%" }}>
              + Add Signatory Line
            </button>
          </div>
        </div>

        {/* RIGHT 1:1 PAPER CANVAS PREVIEW */}
        <div>
          <div style={{ fontSize: 9, fontWeight: 700, color: C.faint, textTransform: "uppercase", letterSpacing: ".07em", marginBottom: 4 }}>
            1:1 Live Paper Preview — Drag blocks directly on paper to position
          </div>
          <div
            onClick={() => { setSelBlock(null); setSelImg(null); setSelTxt(null); setSelSig(null); }}
            style={{
              background: "#fff",
              border: `1px solid ${C.border}`,
              borderRadius: 3,
              boxShadow: "0 4px 20px rgba(0,0,0,.1)",
              width: 500,
              height: 824,
              margin: "0 auto",
              position: "relative",
              overflow: "hidden",
              fontFamily: "'Times New Roman',Times,serif",
              color: "#111",
              willChange: "transform",
            }}
          >
            {/* 1:1 Legal Half-Page Fold / Cut Line Indicator */}
            <div style={{ position: "absolute", left: 0, right: 0, top: 412, borderTop: "2px dashed #2563eb", zIndex: 10, pointerEvents: "none" }} />
            <div style={{ position: "absolute", right: 8, top: 416, fontSize: 9, fontWeight: 700, color: "#2563eb", pointerEvents: "none", zIndex: 10, background: "#eff6ff", padding: "2px 6px", borderRadius: 4, border: "1px solid #bfdbfe" }}>
              ✂ 1:1 HALF-PAGE FOLD / CUT LINE (177.8mm)
            </div>

            {/* Header Blocks */}
            <PBlock bKey="clinicHeader">
              <div style={{ textAlign: blocks.clinicHeader.align, fontSize: blocks.clinicHeader.fontSize, fontWeight: blocks.clinicHeader.bold ? 800 : 400, color: blocks.clinicHeader.color }}>
                {clinicName || hospital?.name || "CLINICAL LABORATORY"}
              </div>
            </PBlock>

            <PBlock bKey="deptLabel">
              <div style={{ textAlign: blocks.deptLabel.align, fontSize: blocks.deptLabel.fontSize, fontWeight: blocks.deptLabel.bold ? 700 : 400, color: blocks.deptLabel.color }}>
                {deptNameOvr}
              </div>
            </PBlock>

            {showAddress && (
              <PBlock bKey="addressLine">
                <div style={{ textAlign: blocks.addressLine.align, fontSize: blocks.addressLine.fontSize, color: blocks.addressLine.color }}>
                  {addressOvr || hospital?.address || "{Address}"}
                </div>
              </PBlock>
            )}

            {showPhone && (
              <PBlock bKey="phoneLine">
                <div style={{ textAlign: blocks.phoneLine.align, fontSize: blocks.phoneLine.fontSize, color: blocks.phoneLine.color }}>
                  Tel: {phoneOvr || hospital?.phone || "{Phone}"}
                </div>
              </PBlock>
            )}

            <PBlock bKey="reportTitle">
              <div style={{ textAlign: blocks.reportTitle.align, fontSize: blocks.reportTitle.fontSize, fontWeight: blocks.reportTitle.bold ? 800 : 400, color: blocks.reportTitle.color || sectionColor }}>
                {reportTitleVal}
              </div>
            </PBlock>

            {/* 1:1 Patient Info Table Canvas Preview (Adapts dynamically if Hospital vs Freestanding/RHU) */}
            <PBlock bKey="patientInfo">
              <div style={{ fontSize: blocks.patientInfo.fontSize || 10, color: blocks.patientInfo.color || "#000" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <tbody>
                    <tr>
                      <td style={{ width: "18%", color: "#666" }}>Patient Name:</td>
                      <td style={{ width: "32%", fontWeight: 700 }}>JUAN DELA CRUZ</td>
                      <td style={{ width: "18%", color: "#666" }}>Date & Time:</td>
                      <td style={{ width: "32%", fontWeight: 700 }}>Aug 12, 2026, 10:20 PM</td>
                    </tr>
                    {isHospital ? (
                      <>
                        <tr>
                          <td style={{ color: "#666" }}>Age / Sex:</td>
                          <td style={{ fontWeight: 700 }}>34y / Male</td>
                          <td style={{ color: "#666" }}>Ward / Room:</td>
                          <td style={{ fontWeight: 700 }}>OP</td>
                        </tr>
                        <tr>
                          <td style={{ color: "#666" }}>Date of Birth:</td>
                          <td style={{ fontWeight: 700 }}>Mar 15, 1992</td>
                          <td style={{ color: "#666" }}>Physician:</td>
                          <td style={{ fontWeight: 700 }}>DR. ANA MARIE B. RAGAY</td>
                        </tr>
                      </>
                    ) : (
                      <>
                        <tr>
                          <td style={{ color: "#666" }}>Age / Sex:</td>
                          <td style={{ fontWeight: 700 }}>34y / Male</td>
                          <td style={{ color: "#666" }}>Physician:</td>
                          <td style={{ fontWeight: 700 }}>DR. ANA MARIE B. RAGAY</td>
                        </tr>
                        <tr>
                          <td style={{ color: "#666" }}>Date of Birth:</td>
                          <td style={{ fontWeight: 700 }}>Mar 15, 1992</td>
                          <td></td>
                          <td></td>
                        </tr>
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </PBlock>

            {/* 1:1 Results Table Canvas Preview */}
            <PBlock bKey="resultsTable">
              <div style={{ fontSize: blocks.resultsTable.fontSize || 9 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: blocks.resultsTable.fontSize || 9 }}>
                  <thead>
                    <tr style={{ background: `rgb(${sc.join(",")})`, color: "#fff" }}>
                      <th style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "left" }}>TEST PARAMETER</th>
                      <th style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center" }}>RESULT VALUE</th>
                      <th style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center" }}>UNIT</th>
                      <th style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center" }}>REFERENCE RANGE</th>
                      <th style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center" }}>FLAG</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr style={{ borderBottom: "1px solid #eee" }}>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px` }}>Hemoglobin</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", fontWeight: 700 }}>14.2</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", color: "#666" }}>g/dL</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", color: "#666" }}>12 – 17</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", fontWeight: 700 }}></td>
                    </tr>
                    <tr style={{ borderBottom: "1px solid #eee" }}>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px` }}>Hematocrit</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", fontWeight: 700 }}>42.5</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", color: "#666" }}>%</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", color: "#666" }}>37 – 51</td>
                      <td style={{ padding: `${(blocks.resultsTable.rowSpacing || 1.4) * 2}px 6px`, textAlign: "center", fontWeight: 700 }}></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </PBlock>

            {/* 1:1 UNIFIED GROUPED SIGNATURE BLOCK (Positioned above 412px half-page fold line) */}
            <div
              onMouseDown={(e) => {
                if (e.target.dataset?.noDrag) return;
                e.preventDefault();
                setSelBlock("signatures");
                setSelImg(null);
                setSelTxt(null);
                setSelSig(null);
                setDrag({ type: "sigGroup", startY: e.clientY, startX: e.clientX, origY: blocks.signatures.y });
              }}
              onClick={(e) => {
                e.stopPropagation();
                setSelBlock("signatures");
                setSelImg(null);
                setSelTxt(null);
                setSelSig(null);
              }}
              style={{
                position: "absolute",
                left: 20,
                right: 20,
                top: blocks.signatures.y,
                cursor: drag?.type === "sigGroup" ? "grabbing" : "grab",
                border: selBlock === "signatures" ? "1.5px dashed " + sectionColor : "1.5px dashed transparent",
                borderRadius: 4,
                padding: "4px 0",
                background: selBlock === "signatures" ? "rgba(37,99,235,.03)" : "transparent",
                zIndex: selBlock === "signatures" ? 10 : 3,
                userSelect: "none"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-around", alignItems: "flex-end", width: "100%" }}>
                {sigs.map((s, i) => {
                  const sigId = s.id || `sig_${i}`;
                  return (
                    <div
                      key={sigId}
                      style={{
                        textAlign: "center",
                        width: Math.floor(100 / sigs.length) + "%",
                        padding: "0 4px"
                      }}
                    >
                      <div style={{ borderTop: "1px solid #333", paddingTop: 3, marginTop: 12 }}>
                        <div style={{ fontWeight: 700, fontSize: sigGroupFontSize, color: "#151e2d" }}>{"{"}{s.field}{"}"}</div>
                        {s.showLic !== false && <div style={{ fontSize: sigGroupFontSize - 1, color: "#64748b" }}>Lic. No. ___</div>}
                        <div style={{ fontSize: sigGroupFontSize - 1, color: "#64748b" }}>{s.role}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Floating Custom Images */}
            {floatImages.map((img) => {
              const isSel = selImg === img.id;
              return (
                <div
                  key={img.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelImg(img.id);
                    setSelTxt(null);
                    setSelBlock(null);
                    setSelSig(null);
                    setDrag({ type: "img", id: img.id, startX: e.clientX, startY: e.clientY, origX: img.x, origY: img.y });
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: "absolute",
                    left: img.x,
                    top: img.y,
                    width: img.width,
                    height: img.height,
                    zIndex: img.behindText ? 1 : 15,
                    cursor: "grab",
                    opacity: img.opacity ?? 1,
                    border: isSel ? "2px solid #7c3aed" : "2px solid transparent",
                    boxSizing: "border-box"
                  }}
                >
                  <img src={img.src} draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain", pointerEvents: "none" }} alt="" />
                </div>
              );
            })}

            {/* Floating Custom Texts */}
            {floatTexts.map((ft) => {
              const isSel = selTxt === ft.id;
              return (
                <div
                  key={ft.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelTxt(ft.id);
                    setSelImg(null);
                    setSelBlock(null);
                    setSelSig(null);
                    setDrag({ type: "txt", id: ft.id, startX: e.clientX, startY: e.clientY, origX: ft.x, origY: ft.y });
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: "absolute",
                    left: ft.x,
                    top: ft.y,
                    zIndex: 16,
                    cursor: "grab",
                    fontSize: ft.fontSize || 11,
                    fontWeight: ft.bold ? 700 : 400,
                    color: ft.color || "#000",
                    whiteSpace: "nowrap",
                    border: isSel ? "1.5px dashed #0369a1" : "1.5px dashed transparent",
                    padding: "1px 3px"
                  }}
                >
                  {ft.text || "Text"}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
