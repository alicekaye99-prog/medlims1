import React, { useState, useMemo, useEffect, useRef } from "react";
import { C, Btn, inp, Card, fmtDate, calcAge, toInputDate } from "../../utils/helpers.jsx";
import { Icon } from "../common/Icons.jsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Helper: Calculate Sunday-to-Saturday weekly bounds
function getSundayWeekRange(dStr) {
  const d = dStr ? new Date(dStr + "T00:00:00") : new Date();
  const day = d.getDay(); // 0 is Sunday
  const sun = new Date(d);
  sun.setDate(d.getDate() - day);
  const sat = new Date(sun);
  sat.setDate(sun.getDate() + 6);

  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;

  return {
    start: fmt(sun),
    end: fmt(sat),
    label: `${sun.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${sat.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
  };
}

export function PhysiciansView({
  results = [],
  patients = [],
  staff = [],
  hospital = {},
  onPrint,
  onBatchPrint,
  onShowDialog
}) {
  const today = toInputDate(); // 'YYYY-MM-DD'
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth(); // 0-11

  // Physician Autocomplete State (Blank by default)
  const [searchDoctor, setSearchDoctor] = useState("");
  const [selectedDoctorName, setSelectedDoctorName] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Calendar Navigation State
  const [viewYear, setViewYear] = useState(currentYear);
  const [viewMonth, setViewMonth] = useState(currentMonth); // 0-11
  const [calendarMode, setCalendarMode] = useState("month"); // 'month' | 'year12'
  
  // Drill-down State: 'calendar' | 'day-patients' | 'patient-tests'
  const [drillLevel, setDrillLevel] = useState("calendar");
  const [selectedDateStr, setSelectedDateStr] = useState(null);
  const [selectedPatientObj, setSelectedPatientObj] = useState(null);

  // Patient / MRN Free-Text Search Filter
  const [patientSearchTerm, setPatientSearchTerm] = useState("");

  // Map of patients for fast O(1) demographic lookup
  const patientMap = useMemo(() => {
    const map = new Map();
    (patients || []).forEach((p) => {
      if (p && p.id) map.set(p.id, p);
    });
    return map;
  }, [patients]);

  const getP = (id) => patientMap.get(id);

  // Close typeahead dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 1. Build Doctor Directory from staff registry + historical lab results
  const doctorDirectory = useMemo(() => {
    const docMap = new Map();

    (staff || []).forEach((s) => {
      if (
        s &&
        (s.role === "Physician" ||
          String(s.role || "").toLowerCase().includes("doctor") ||
          String(s.name || "").toLowerCase().startsWith("dr."))
      ) {
        const key = s.name.trim().toLowerCase();
        docMap.set(key, {
          name: s.name.trim(),
          role: s.role || "Physician",
          licenseNo: s.licenseNo || "",
          phone: s.phone || "",
          email: s.email || ""
        });
      }
    });

    (results || []).forEach((r) => {
      const docName = (r.physician || "").trim();
      if (docName) {
        const key = docName.toLowerCase();
        if (!docMap.has(key)) {
          docMap.set(key, {
            name: docName,
            role: "Requesting Physician",
            licenseNo: "",
            phone: "",
            email: ""
          });
        }
      }
    });

    return Array.from(docMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [staff, results]);

  const filteredDoctors = useMemo(() => {
    const q = searchDoctor.toLowerCase().trim();
    if (!q) return doctorDirectory;
    return doctorDirectory.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        (d.licenseNo && d.licenseNo.toLowerCase().includes(q))
    );
  }, [doctorDirectory, searchDoctor]);

  const currentDoctor = useMemo(() => {
    if (!selectedDoctorName) return null;
    return (
      doctorDirectory.find(
        (d) => d.name.toLowerCase() === selectedDoctorName.toLowerCase()
      ) || {
        name: selectedDoctorName,
        role: "Physician",
        licenseNo: "",
        phone: "",
        email: ""
      }
    );
  }, [doctorDirectory, selectedDoctorName]);

  // 2. High-Performance Indexed Map: Date ('YYYY-MM-DD') -> Aggregates & Patient Buckets
  const doctorDateMap = useMemo(() => {
    const map = new Map();
    if (!selectedDoctorName) return map;

    const docKey = selectedDoctorName.trim().toLowerCase();

    for (let i = 0; i < results.length; i++) {
      const r = results[i];
      if ((r.physician || "").trim().toLowerCase() !== docKey || !r.date) continue;

      if (!map.has(r.date)) {
        map.set(r.date, {
          date: r.date,
          totalTests: 0,
          uniquePatientIds: new Set(),
          patientsMap: new Map(),
          results: []
        });
      }

      const dayObj = map.get(r.date);
      dayObj.totalTests += 1;
      dayObj.results.push(r);
      if (r.patientId) dayObj.uniquePatientIds.add(r.patientId);

      const ptKey = r.patientId || r.patientMrn || r.patientName || "unknown";
      if (!dayObj.patientsMap.has(ptKey)) {
        const pt = getP(r.patientId);
        dayObj.patientsMap.set(ptKey, {
          patientKey: ptKey,
          patientId: r.patientId,
          name: pt ? pt.name : (r.patientName || "Unknown Patient"),
          mrn: pt ? (pt.mrn || pt.pid || "—") : (r.patientMrn || "—"),
          age: pt?.age || calcAge(pt?.dob),
          gender: pt?.gender || "—",
          ward: r.ward || "—",
          exams: []
        });
      }
      dayObj.patientsMap.get(ptKey).exams.push(r);
    }

    return map;
  }, [results, selectedDoctorName, patientMap]);

  // Rolling 12-Month Array Generator based on active viewYear and viewMonth
  const rolling12Months = useMemo(() => {
    const list = [];
    const pad = (n) => String(n).padStart(2, "0");

    for (let offset = 11; offset >= 0; offset--) {
      let m = viewMonth - offset;
      let y = viewYear;
      while (m < 0) {
        m += 12;
        y -= 1;
      }

      const prefix = `${y}-${pad(m + 1)}`;
      let monthTests = 0;
      const patientSet = new Set();

      doctorDateMap.forEach((val, dateKey) => {
        if (dateKey.startsWith(prefix)) {
          monthTests += val.totalTests;
          val.uniquePatientIds.forEach((pid) => patientSet.add(pid));
        }
      });

      list.push({
        year: y,
        monthIndex: m,
        monthName: MONTH_NAMES[m],
        prefix,
        totalTests: monthTests,
        uniquePatients: patientSet.size,
        isCurrentSelection: y === viewYear && m === viewMonth
      });
    }

    return list;
  }, [viewYear, viewMonth, doctorDateMap]);

  // 3. Dynamic Stat Cards Calculation
  const viewMetrics = useMemo(() => {
    if (!selectedDoctorName) return { totalTests: 0, uniquePatients: 0, scopeLabel: "" };

    let totalTests = 0;
    const patientSet = new Set();
    const pad = (n) => String(n).padStart(2, "0");

    if (calendarMode === "month") {
      const prefix = `${viewYear}-${pad(viewMonth + 1)}`;
      doctorDateMap.forEach((val, dateKey) => {
        if (dateKey.startsWith(prefix)) {
          totalTests += val.totalTests;
          val.uniquePatientIds.forEach((pid) => patientSet.add(pid));
        }
      });
      return {
        totalTests,
        uniquePatients: patientSet.size,
        scopeLabel: `in ${MONTH_NAMES[viewMonth]} ${viewYear}`
      };
    } else {
      const validPrefixes = new Set(rolling12Months.map((m) => m.prefix));

      doctorDateMap.forEach((val, dateKey) => {
        const prefix = dateKey.slice(0, 7);
        if (validPrefixes.has(prefix)) {
          totalTests += val.totalTests;
          val.uniquePatientIds.forEach((pid) => patientSet.add(pid));
        }
      });

      const startLabel = rolling12Months[0] ? `${rolling12Months[0].monthName.slice(0, 3)} ${rolling12Months[0].year}` : "";
      const endLabel = rolling12Months[11] ? `${rolling12Months[11].monthName.slice(0, 3)} ${rolling12Months[11].year}` : "";

      return {
        totalTests,
        uniquePatients: patientSet.size,
        scopeLabel: `in 12-month period (${startLabel} – ${endLabel})`
      };
    }
  }, [doctorDateMap, calendarMode, viewYear, viewMonth, selectedDoctorName, rolling12Months]);

  // Calendar Single Month Navigation Controls
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // 12-Month Period Navigation Controls (Shifts by 12 months)
  const handlePrev12Months = () => {
    setViewYear((y) => y - 1);
  };

  const handleNext12Months = () => {
    setViewYear((y) => y + 1);
  };

  const handleJumpToToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setDrillLevel("calendar");
  };

  // Calendar Grid Cells Generator
  const getMonthCalendarDays = (year, monthIndex) => {
    const firstDayIndex = new Date(year, monthIndex, 1).getDay();
    const totalDaysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const totalDaysInPrevMonth = new Date(year, monthIndex, 0).getDate();

    const days = [];
    const pad = (n) => String(n).padStart(2, "0");

    // Prev month padding
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = totalDaysInPrevMonth - i;
      let prevM = monthIndex - 1;
      let prevY = year;
      if (prevM < 0) {
        prevM = 11;
        prevY -= 1;
      }
      const dateStr = `${prevY}-${pad(prevM + 1)}-${pad(dayNum)}`;
      days.push({
        dayNum,
        dateStr,
        isCurrentMonth: false,
        isPrevMonth: true
      });
    }

    // Current month days
    for (let d = 1; d <= totalDaysInMonth; d++) {
      const dateStr = `${year}-${pad(monthIndex + 1)}-${pad(d)}`;
      days.push({
        dayNum: d,
        dateStr,
        isCurrentMonth: true,
        isToday: dateStr === today
      });
    }

    // Next month padding (complete grid rows to 35 or 42)
    const totalGridSlots = days.length <= 35 ? 35 : 42;
    const remainingSlots = totalGridSlots - days.length;
    for (let d = 1; d <= remainingSlots; d++) {
      let nextM = monthIndex + 1;
      let nextY = year;
      if (nextM > 11) {
        nextM = 0;
        nextY += 1;
      }
      const dateStr = `${nextY}-${pad(nextM + 1)}-${pad(d)}`;
      days.push({
        dayNum: d,
        dateStr,
        isCurrentMonth: false,
        isNextMonth: true
      });
    }

    return days;
  };

  const currentMonthDays = useMemo(
    () => getMonthCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  // Click on a calendar day
  const handleDateClick = (dateStr) => {
    const dayData = doctorDateMap.get(dateStr);
    if (!dayData || dayData.totalTests === 0) return;

    setSelectedDateStr(dateStr);
    setSelectedPatientObj(null);
    setDrillLevel("day-patients");
  };

  // Patients on the selected drilldown date
  const selectedDayData = useMemo(() => {
    if (!selectedDateStr) return null;
    const data = doctorDateMap.get(selectedDateStr);
    if (!data) return null;

    let patientsList = Array.from(data.patientsMap.values());
    const q = patientSearchTerm.toLowerCase().trim();
    if (q) {
      patientsList = patientsList.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.mrn.toLowerCase().includes(q)
      );
    }

    return {
      ...data,
      patientsList
    };
  }, [selectedDateStr, doctorDateMap, patientSearchTerm]);

  // Export / Print PDF Census
  const handleExportPDF = () => {
    if (!currentDoctor) {
      if (onShowDialog) {
        onShowDialog({
          title: "Select Physician",
          message: "Please search and select a physician before exporting a referral census."
        });
      } else {
        alert("Please select a physician first.");
      }
      return;
    }

    const pad = (n) => String(n).padStart(2, "0");
    const monthPrefix = `${viewYear}-${pad(viewMonth + 1)}`;
    const validPrefixes = new Set(rolling12Months.map((m) => m.prefix));
    const recordsToExport = [];

    doctorDateMap.forEach((val, dateKey) => {
      if (calendarMode === "month" && !dateKey.startsWith(monthPrefix)) return;
      if (calendarMode === "year12" && !validPrefixes.has(dateKey.slice(0, 7))) return;
      val.results.forEach((r) => recordsToExport.push(r));
    });

    if (recordsToExport.length === 0) {
      if (onShowDialog) {
        onShowDialog({
          title: "No Records Found",
          message: `No laboratory referral records found for ${currentDoctor.name} in the selected period.`
        });
      } else {
        alert("No records found to export.");
      }
      return;
    }

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const W = 297;
    const navy = [15, 45, 82];
    const grey = [80, 80, 80];
    const black = [15, 30, 45];

    let y = 12;
    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...navy);
    doc.text(hospital?.name || "CLINICAL LABORATORY", W / 2, y, { align: "center" });
    y += 5;

    doc.setFontSize(8.5);
    doc.setFont("times", "normal");
    doc.setTextColor(...grey);
    if (hospital?.address) {
      doc.text(hospital.address, W / 2, y, { align: "center" });
      y += 4;
    }
    if (hospital?.phone) {
      doc.text("Tel: " + hospital.phone, W / 2, y, { align: "center" });
      y += 4;
    }

    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...navy);
    doc.text(`PHYSICIAN REFERRAL CENSUS — ${currentDoctor.name.toUpperCase()}`, W / 2, y, { align: "center" });
    y += 4;

    const startLabel = rolling12Months[0] ? `${rolling12Months[0].monthName.slice(0, 3)} ${rolling12Months[0].year}` : "";
    const endLabel = rolling12Months[11] ? `${rolling12Months[11].monthName.slice(0, 3)} ${rolling12Months[11].year}` : "";

    const scopeTitle =
      calendarMode === "month"
        ? `Month: ${MONTH_NAMES[viewMonth]} ${viewYear}`
        : `12-Month Period: ${startLabel} – ${endLabel}`;

    doc.setFont("times", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...grey);
    doc.text(
      `${scopeTitle.toUpperCase()}   ·   TOTAL EXAMS: ${viewMetrics.totalTests}   ·   TOTAL PATIENTS: ${viewMetrics.uniquePatients}`,
      W / 2,
      y,
      { align: "center" }
    );
    y += 3;

    doc.setDrawColor(15, 45, 82);
    doc.setLineWidth(0.5);
    doc.line(10, y, W - 10, y);
    y += 5;

    const head = [["No.", "Date", "Result No.", "Patient Name", "PID/MRN", "Ward", "Section", "Test Results Summary", "Time"]];
    const body = recordsToExport
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .map((r, i) => {
        const pt = getP(r.patientId);
        const ptName = pt ? pt.name : (r.patientName || "—");
        const ptMrn = pt ? (pt.mrn || pt.pid) : (r.patientMrn || "—");
        const summaryText = (r.lines || [])
          .map((l) => `${l.testName}: ${l.value} ${l.unit || ""}${l.flag ? ` [${l.flag}]` : ""}`)
          .join("; ");

        return [
          String(i + 1),
          fmtDate(r.date),
          r.resultNo || r.id.slice(0, 8),
          ptName,
          ptMrn,
          r.ward || "—",
          r.sectionLabel || r.section,
          summaryText || "—",
          r.time || "—"
        ];
      });

    autoTable(doc, {
      startY: y,
      head,
      body,
      margin: { left: 10, right: 10 },
      styles: { font: "times", fontSize: 7.5, cellPadding: 2, textColor: black },
      headStyles: { fillColor: [15, 45, 82], textColor: [255, 255, 255], fontStyle: "bold", halign: "center", fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 22, halign: "center" },
        2: { cellWidth: 24, halign: "center", fontStyle: "bold" },
        3: { cellWidth: 46, halign: "left", fontStyle: "bold" },
        4: { cellWidth: 24, halign: "center" },
        5: { cellWidth: 16, halign: "center" },
        6: { cellWidth: 32, halign: "left" },
        7: { cellWidth: 85, halign: "left" },
        8: { cellWidth: 18, halign: "center" }
      }
    });

    const safeDoc = currentDoctor.name.replace(/[^a-zA-Z0-9]/g, "_");
    const filename = `Census_${safeDoc}_${calendarMode === "month" ? `${viewYear}_${pad(viewMonth + 1)}` : `12Months_${viewYear}`}.pdf`;

    if (window.electronAPI && window.electronAPI.savePDF) {
      const dataUri = doc.output("datauristring");
      const base64 = dataUri.split(",")[1];
      window.electronAPI.savePDF(filename, base64).then((res) => {
        if (res && res.success && res.filePath) {
          window.electronAPI.printPDF(res.filePath, filename);
        }
      });
    } else {
      doc.save(filename);
    }
  };

  const start12MonthLabel = rolling12Months[0] ? `${rolling12Months[0].monthName.slice(0, 3)} ${rolling12Months[0].year}` : "";
  const end12MonthLabel = rolling12Months[11] ? `${rolling12Months[11].monthName.slice(0, 3)} ${rolling12Months[11].year}` : "";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: "100%", width: "100%" }}>
      
      {/* CSS Animations */}
      <style>{`
        @keyframes medlimsFadeSlideIn {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .view-transition {
          animation: medlimsFadeSlideIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          will-change: opacity, transform;
        }
        .cal-day-cell {
          transition: background 0.12s ease, border-color 0.12s ease, transform 0.12s ease;
        }
        .cal-day-cell:hover {
          transform: translateY(-1px);
        }
      `}</style>

      {/* ── 1. Page Header Bar ── */}
      <Card style={{ padding: "14px 22px", background: "#ffffff", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: C.accentLight, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="physicians" size={22} color={C.accent} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>Physician Clinical Directory & Referral Census</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 1 }}>Calendar referral mapping, daily patient breakdowns, and laboratory census summaries</div>
          </div>
        </div>

        <button
          onClick={handleExportPDF}
          style={Btn("accent", { height: 36, padding: "0 18px", fontSize: 12, fontWeight: 700 })}
        >
          Export / Print Census PDF
        </button>
      </Card>

      {/* ── 2. Top Search Bar (Full Width, No Right Badge) ── */}
      <div ref={dropdownRef} style={{ position: "relative", width: "100%" }}>
        <Card style={{ padding: "8px 16px", background: "#ffffff", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", color: C.muted }}>
            <Icon name="search" size={18} color={C.muted} />
          </div>

          <input
            type="text"
            value={searchDoctor}
            onChange={(e) => {
              setSearchDoctor(e.target.value);
              setIsDropdownOpen(true);
            }}
            onFocus={() => setIsDropdownOpen(true)}
            placeholder={
              selectedDoctorName
                ? `Selected: ${selectedDoctorName} — (Click or type to switch physician)...`
                : "Search physician by name, PRC license number, or click to browse directory..."
            }
            style={inp({
              flex: 1,
              width: "100%",
              height: 40,
              fontSize: 13,
              border: "none",
              background: "transparent",
              paddingLeft: 4,
              boxShadow: "none",
              fontWeight: 500
            })}
          />

          {searchDoctor && (
            <button
              onClick={() => {
                setSearchDoctor("");
                setIsDropdownOpen(true);
              }}
              style={{ background: "transparent", border: "none", color: C.muted, cursor: "pointer", fontSize: 14, padding: "4px 8px" }}
              title="Clear Search"
            >
              ✕
            </button>
          )}
        </Card>

        {/* Floating Autocomplete Dropdown */}
        {isDropdownOpen && (
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 6px)",
              left: 0,
              right: 0,
              maxHeight: 320,
              overflowY: "auto",
              background: "#ffffff",
              borderRadius: 8,
              border: `1px solid ${C.border}`,
              boxShadow: "0 18px 40px rgba(15,23,42,0.18)",
              zIndex: 1000,
              display: "flex",
              flexDirection: "column"
            }}
          >
            <div style={{ padding: "8px 16px", background: C.surface, borderBottom: `1px solid ${C.border}`, fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", display: "flex", justifyContent: "space-between" }}>
              <span>Physicians Directory ({filteredDoctors.length})</span>
              <span>Total Referrals</span>
            </div>

            {filteredDoctors.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: C.muted, fontSize: 12.5 }}>
                No physicians found matching "{searchDoctor}".
              </div>
            ) : (
              filteredDoctors.map((doc) => {
                const isSelected = selectedDoctorName.toLowerCase() === doc.name.toLowerCase();
                const docReferrals = results.filter((r) => (r.physician || "").trim().toLowerCase() === doc.name.toLowerCase()).length;

                return (
                  <div
                    key={doc.name}
                    onClick={() => {
                      setSelectedDoctorName(doc.name);
                      setIsDropdownOpen(false);
                      setSearchDoctor("");
                      setDrillLevel("calendar");
                    }}
                    style={{
                      padding: "12px 18px",
                      borderBottom: `1px solid ${C.border}`,
                      background: isSelected ? C.accentLight : "#ffffff",
                      borderLeft: isSelected ? `4px solid ${C.accent}` : "4px solid transparent",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center"
                    }}
                    onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.background = C.surface; }}
                    onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.background = "#ffffff"; }}
                  >
                    <div>
                      <div style={{ fontWeight: isSelected ? 700 : 600, fontSize: 13, color: isSelected ? C.primary : C.text }}>
                        {doc.name}
                      </div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2, fontFamily: "monospace" }}>
                        {doc.licenseNo ? `PRC License: ${doc.licenseNo}` : "Physician"} {doc.phone ? `• Tel: ${doc.phone}` : ""}
                      </div>
                    </div>

                    <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 12, background: isSelected ? C.accentMid : C.surface, color: isSelected ? C.primary : C.muted, fontFamily: "monospace" }}>
                      {docReferrals} exam{docReferrals !== 1 ? "s" : ""}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* ── 3. Content Area: Blank Default State or Full Physician Workspace ── */}
      {!selectedDoctorName || !currentDoctor ? (
        /* Clean Blank Initial State */
        <Card style={{ padding: 64, textAlign: "center", background: "#ffffff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", background: C.surface, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted }}>
            <Icon name="physicians" size={28} color={C.muted} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>No Physician Selected</div>
            <div style={{ fontSize: 12.5, color: C.muted, marginTop: 4, maxWidth: 440, lineHeight: 1.5 }}>
              Click or type in the search bar above to select a registered physician and inspect their referral calendar, daily patient breakdown, and census logs.
            </div>
          </div>
          <button
            onClick={() => setIsDropdownOpen(true)}
            style={Btn("ghost", { height: 34, fontSize: 12, padding: "0 18px", marginTop: 6 })}
          >
            Browse Physicians Directory
          </button>
        </Card>
      ) : (
        /* Active Physician Dashboard (KPIs, Calendar, and Drill-downs) */
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }} className="view-transition">
          
          {/* Physician Info Card + 2 Simplified Stat Cards */}
          <Card style={{ overflow: "hidden" }}>
            <div style={{ padding: "16px 22px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: "50%", background: C.primary, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 15 }}>
                  {currentDoctor.name.replace(/^(dr\.|dr)\s+/i, "").slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 800, fontSize: 16, color: C.text }}>{currentDoctor.name}</span>
                    <span style={{ padding: "2px 8px", borderRadius: 10, background: C.accentLight, color: C.accent, border: `1px solid ${C.accentMid}`, fontSize: 10.5, fontWeight: 700 }}>
                      Attending Physician
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 12, marginTop: 3, fontSize: 11.5, color: C.muted }}>
                    <span>PRC License: <strong style={{ fontFamily: "monospace", color: C.text }}>{currentDoctor.licenseNo || "—"}</strong></span>
                    <span>•</span>
                    <span>Phone: <strong style={{ fontFamily: "monospace", color: C.text }}>{currentDoctor.phone || "—"}</strong></span>
                    <span>•</span>
                    <span>Clinical Referral Network</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2 Stat Cards */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", background: "#ffffff", borderTop: `1px solid ${C.border}` }}>
              <div style={{ padding: "16px 24px", borderRight: `1px solid ${C.border}` }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Total Lab Tests Requested
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: C.text, marginTop: 4, fontFamily: "monospace" }}>
                  {viewMetrics.totalTests}
                </div>
                <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>{viewMetrics.scopeLabel}</div>
              </div>

              <div style={{ padding: "16px 24px" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Total Patients
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: C.accent, marginTop: 4, fontFamily: "monospace" }}>
                  {viewMetrics.uniquePatients}
                </div>
                <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>distinct individuals</div>
              </div>
            </div>
          </Card>

          {/* Interactive Calendar Workspace */}
          <Card style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
            
            {/* Navigation & Toolbar Header */}
            <div style={{ padding: "12px 20px", background: "#ffffff", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              
              {/* Left: View Mode Navigation or Breadcrumbs */}
              {drillLevel === "calendar" ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  {calendarMode === "month" ? (
                    <>
                      {/* Single Month Prev/Next Controls */}
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <button
                          onClick={handlePrevMonth}
                          style={Btn("ghost", { height: 32, padding: "0 10px", fontSize: 12 })}
                          title="Previous Month"
                        >
                          ‹
                        </button>
                        <span style={{ fontWeight: 800, fontSize: 16, color: C.primary, minWidth: 160, textAlign: "center" }}>
                          {MONTH_NAMES[viewMonth]} {viewYear}
                        </span>
                        <button
                          onClick={handleNextMonth}
                          style={Btn("ghost", { height: 32, padding: "0 10px", fontSize: 12 })}
                          title="Next Month"
                        >
                          ›
                        </button>
                      </div>
                      <button
                        onClick={handleJumpToToday}
                        style={Btn("ghost", { height: 32, fontSize: 11.5, padding: "0 12px" })}
                      >
                        Today
                      </button>
                    </>
                  ) : (
                    <>
                      {/* 12-Month Overview Prev/Next 12-Month Controls */}
                      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <button
                          onClick={handlePrev12Months}
                          style={Btn("ghost", { height: 32, padding: "0 10px", fontSize: 12 })}
                          title="Previous 12 Months"
                        >
                          ‹
                        </button>
                        <span style={{ fontWeight: 800, fontSize: 15, color: C.primary, minWidth: 260, textAlign: "center" }}>
                          12-Month Period: {start12MonthLabel} – {end12MonthLabel}
                        </span>
                        <button
                          onClick={handleNext12Months}
                          style={Btn("ghost", { height: 32, padding: "0 10px", fontSize: 12 })}
                          title="Next 12 Months"
                        >
                          ›
                        </button>
                      </div>
                      <button
                        onClick={handleJumpToToday}
                        style={Btn("ghost", { height: 32, fontSize: 11.5, padding: "0 12px" })}
                        title="Jump to Current 12-Month Period"
                      >
                        Current Period
                      </button>
                    </>
                  )}
                </div>
              ) : (
                /* Breadcrumbs for Drill-down */
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                  <button
                    onClick={() => {
                      setDrillLevel("calendar");
                      setSelectedDateStr(null);
                      setSelectedPatientObj(null);
                    }}
                    style={Btn("ghost", { height: 30, fontSize: 11.5, padding: "0 10px" })}
                  >
                    ← Back to Calendar
                  </button>

                  <span style={{ color: C.muted }}>/</span>
                  
                  {drillLevel === "patient-tests" ? (
                    <>
                      <button
                        onClick={() => {
                          setDrillLevel("day-patients");
                          setSelectedPatientObj(null);
                        }}
                        style={{ background: "none", border: "none", color: C.accent, fontWeight: 700, cursor: "pointer", fontSize: 13, padding: 0 }}
                      >
                        {fmtDate(selectedDateStr)}
                      </button>
                      <span style={{ color: C.muted }}>/</span>
                      <span style={{ fontWeight: 800, color: C.text }}>{selectedPatientObj?.name}</span>
                    </>
                  ) : (
                    <span style={{ fontWeight: 800, color: C.text }}>
                      {fmtDate(selectedDateStr)} ({selectedDayData?.totalTests || 0} Exams)
                    </span>
                  )}
                </div>
              )}

              {/* Right: Mode Toggle (Single Month vs 12-Month Overview) & Patient Search */}
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {drillLevel === "calendar" && (
                  <div style={{ display: "inline-flex", background: "#f1f5f9", padding: 2, borderRadius: 6, border: `1px solid ${C.border}` }}>
                    <button
                      onClick={() => setCalendarMode("month")}
                      style={{
                        padding: "5px 12px",
                        borderRadius: 4,
                        border: "none",
                        background: calendarMode === "month" ? "#ffffff" : "transparent",
                        color: calendarMode === "month" ? C.primary : C.muted,
                        fontWeight: calendarMode === "month" ? 700 : 500,
                        fontSize: 11.5,
                        cursor: "pointer",
                        boxShadow: calendarMode === "month" ? "0 1px 2px rgba(0,0,0,0.06)" : "none"
                      }}
                    >
                      Single Month
                    </button>
                    <button
                      onClick={() => setCalendarMode("year12")}
                      style={{
                        padding: "5px 12px",
                        borderRadius: 4,
                        border: "none",
                        background: calendarMode === "year12" ? "#ffffff" : "transparent",
                        color: calendarMode === "year12" ? C.primary : C.muted,
                        fontWeight: calendarMode === "year12" ? 700 : 500,
                        fontSize: 11.5,
                        cursor: "pointer",
                        boxShadow: calendarMode === "year12" ? "0 1px 2px rgba(0,0,0,0.06)" : "none"
                      }}
                    >
                      12-Month Overview
                    </button>
                  </div>
                )}

                {drillLevel === "day-patients" && (
                  <div style={{ position: "relative" }}>
                    <input
                      type="text"
                      value={patientSearchTerm}
                      onChange={(e) => setPatientSearchTerm(e.target.value)}
                      placeholder="Filter patient on this date..."
                      style={inp({ width: 220, height: 30, fontSize: 11.5, paddingLeft: 26 })}
                    />
                    <div style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: C.muted }}>
                      <Icon name="search" size={12} color={C.muted} />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── View Content Container ── */}
            <div style={{ padding: 18, background: "#f8fafc", minHeight: 460 }}>
              
              {/* LEVEL 0A: SINGLE MONTH CALENDAR VIEW */}
              {drillLevel === "calendar" && calendarMode === "month" && (
                <div key={`month-${viewYear}-${viewMonth}`} className="view-transition" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  
                  {/* 7 Days of Week Header */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, textAlign: "center", fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: "0.05em", paddingBottom: 4 }}>
                    {DAY_LABELS.map((d) => (
                      <div key={d} style={{ padding: "4px 0" }}>{d}</div>
                    ))}
                  </div>

                  {/* 35/42 Days Grid */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
                    {currentMonthDays.map((cell) => {
                      const dayData = doctorDateMap.get(cell.dateStr);
                      const hasActivity = dayData && dayData.totalTests > 0;
                      const patientCount = dayData ? dayData.uniquePatientIds.size : 0;
                      const testCount = dayData ? dayData.totalTests : 0;

                      return (
                        <div
                          key={cell.dateStr}
                          className="cal-day-cell"
                          onClick={() => cell.isCurrentMonth && hasActivity && handleDateClick(cell.dateStr)}
                          style={{
                            minHeight: 86,
                            padding: 8,
                            borderRadius: 8,
                            border: `1px solid ${cell.isToday ? C.accent : hasActivity ? C.accentMid : C.border}`,
                            background: cell.isCurrentMonth
                              ? hasActivity
                                ? "#ffffff"
                                : "#fafafa"
                              : "#f1f5f9",
                            opacity: cell.isCurrentMonth ? 1 : 0.45,
                            cursor: cell.isCurrentMonth && hasActivity ? "pointer" : "default",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            boxShadow: hasActivity && cell.isCurrentMonth ? "0 1px 3px rgba(15,23,42,0.06)" : "none",
                            position: "relative"
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span
                              style={{
                                fontWeight: cell.isToday ? 800 : cell.isCurrentMonth ? 700 : 500,
                                fontSize: 12,
                                color: cell.isToday ? C.accent : cell.isCurrentMonth ? C.text : C.muted,
                                width: 22,
                                height: 22,
                                borderRadius: "50%",
                                background: cell.isToday ? C.accentLight : "transparent",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center"
                              }}
                            >
                              {cell.dayNum}
                            </span>

                            {cell.isToday && (
                              <span style={{ fontSize: 9.5, fontWeight: 800, color: C.accent, textTransform: "uppercase" }}>
                                Today
                              </span>
                            )}
                          </div>

                          {cell.isCurrentMonth && hasActivity ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: 3, marginTop: 6 }}>
                              <div
                                style={{
                                  background: C.accentLight,
                                  border: `1px solid ${C.accentMid}`,
                                  color: C.accent,
                                  borderRadius: 6,
                                  padding: "3px 6px",
                                  fontSize: 10.5,
                                  fontWeight: 700,
                                  textAlign: "center"
                                }}
                              >
                                {patientCount} Patient{patientCount !== 1 ? "s" : ""}
                              </div>

                              <div style={{ fontSize: 10, color: C.muted, textAlign: "center", fontFamily: "monospace" }}>
                                {testCount} test{testCount !== 1 ? "s" : ""}
                              </div>
                            </div>
                          ) : cell.isCurrentMonth ? (
                            <div style={{ fontSize: 10, color: "#cbd5e1", textAlign: "center", marginTop: "auto" }}>
                              No activity
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* LEVEL 0B: 12-MONTH OVERVIEW (12 MINI CALENDARS GRID) */}
              {drillLevel === "calendar" && calendarMode === "year12" && (
                <div key={`year12-view-${viewYear}-${viewMonth}`} className="view-transition" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
                  {rolling12Months.map((mObj) => {
                    const miniDays = getMonthCalendarDays(mObj.year, mObj.monthIndex);

                    return (
                      <div
                        key={mObj.prefix}
                        onClick={() => {
                          setViewYear(mObj.year);
                          setViewMonth(mObj.monthIndex);
                          setCalendarMode("month");
                        }}
                        style={{
                          background: "#ffffff",
                          borderRadius: 8,
                          border: `1px solid ${mObj.isCurrentSelection ? C.accent : C.border}`,
                          padding: 12,
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                          transition: "transform 0.12s ease, border-color 0.12s ease"
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = "translateY(-2px)";
                          e.currentTarget.style.borderColor = C.accent;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = "none";
                          e.currentTarget.style.borderColor = mObj.isCurrentSelection ? C.accent : C.border;
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <span style={{ fontWeight: 800, fontSize: 13, color: C.text }}>
                              {mObj.monthName} {mObj.year}
                            </span>
                          </div>
                          <span style={{ fontSize: 10.5, fontWeight: 700, color: mObj.totalTests > 0 ? C.accent : C.muted, background: mObj.totalTests > 0 ? C.accentLight : C.surface, padding: "2px 6px", borderRadius: 4 }}>
                            {mObj.totalTests} tests
                          </span>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, textAlign: "center" }}>
                          {miniDays.map((md, idx) => {
                            const dayData = doctorDateMap.get(md.dateStr);
                            const hasAct = md.isCurrentMonth && dayData && dayData.totalTests > 0;

                            return (
                              <div
                                key={idx}
                                style={{
                                  height: 16,
                                  fontSize: 8.5,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderRadius: 2,
                                  background: hasAct ? C.accent : "transparent",
                                  color: hasAct ? "#ffffff" : md.isCurrentMonth ? "#94a3b8" : "transparent",
                                  fontWeight: hasAct ? 800 : 400
                                }}
                              >
                                {md.dayNum}
                              </div>
                            );
                          })}
                        </div>

                        <div style={{ fontSize: 10, color: C.muted, textAlign: "right", borderTop: `1px solid ${C.border}`, paddingTop: 4 }}>
                          {mObj.uniquePatients} unique patient{mObj.uniquePatients !== 1 ? "s" : ""}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DRILLDOWN LEVEL 1: PATIENTS LIST ON SELECTED DATE */}
              {drillLevel === "day-patients" && selectedDayData && (
                <div key={`day-view-${selectedDateStr}`} className="view-transition" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  
                  <div style={{ padding: "10px 14px", background: "#ffffff", borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: C.muted }}>
                      Showing <strong style={{ color: C.primary }}>{selectedDayData.patientsList.length}</strong> patient(s) seen by {currentDoctor.name} on {fmtDate(selectedDateStr)}
                    </span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: C.accent, background: C.accentLight, padding: "3px 8px", borderRadius: 4 }}>
                      {selectedDayData.totalTests} total test records
                    </span>
                  </div>

                  {selectedDayData.patientsList.length === 0 ? (
                    <div style={{ padding: 40, textAlign: "center", color: C.muted, background: "#fff", borderRadius: 8 }}>
                      No patients matching filter on this date.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {selectedDayData.patientsList.map((pt) => (
                        <div
                          key={pt.patientKey}
                          onClick={() => {
                            setSelectedPatientObj(pt);
                            setDrillLevel("patient-tests");
                          }}
                          style={{
                            padding: "14px 18px",
                            background: "#ffffff",
                            borderRadius: 8,
                            border: `1px solid ${C.border}`,
                            cursor: "pointer",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            transition: "border-color 0.12s ease, box-shadow 0.12s ease"
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = C.accent;
                            e.currentTarget.style.boxShadow = "0 2px 6px rgba(37,99,235,0.08)";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = C.border;
                            e.currentTarget.style.boxShadow = "none";
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <div style={{ width: 36, height: 36, borderRadius: "50%", background: C.surface, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 12, color: C.primary }}>
                              {pt.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13.5, color: C.text }}>
                                {pt.name}
                              </div>
                              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                                PID/MRN: <strong style={{ fontFamily: "monospace", color: C.primary }}>{pt.mrn}</strong> • {pt.age} / {pt.gender} • Ward: {pt.ward}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ padding: "3px 10px", borderRadius: 12, background: C.accentLight, color: C.accent, fontWeight: 700, fontSize: 11, border: `1px solid ${C.accentMid}` }}>
                              {pt.exams.length} Test Exam{pt.exams.length !== 1 ? "s" : ""}
                            </span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: C.accent }}>
                              View Tests →
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* DRILLDOWN LEVEL 2: PATIENT TEST DETAILS */}
              {drillLevel === "patient-tests" && selectedPatientObj && (
                <div key="patient-tests-view" className="view-transition" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  
                  {/* Patient Header */}
                  <div style={{ padding: "12px 18px", background: "#ffffff", borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 14, color: C.text }}>{selectedPatientObj.name}</div>
                      <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>
                        MRN: <strong style={{ fontFamily: "monospace", color: C.primary }}>{selectedPatientObj.mrn}</strong> • {selectedPatientObj.age} / {selectedPatientObj.gender} • Ward: {selectedPatientObj.ward}
                      </div>
                    </div>

                    <span style={{ fontSize: 11.5, fontWeight: 700, color: C.primary, background: C.surface, border: `1px solid ${C.border}`, padding: "4px 10px", borderRadius: 6 }}>
                      Referral Date: {fmtDate(selectedDateStr)}
                    </span>
                  </div>

                  {/* Test Parameter Tables */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {selectedPatientObj.exams.map((exam) => (
                      <div key={exam.id} style={{ background: "#ffffff", borderRadius: 8, border: `1px solid ${C.border}`, overflow: "hidden" }}>
                        
                        <div style={{ padding: "8px 14px", background: C.surface, borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontWeight: 800, fontSize: 12, fontFamily: "monospace", color: C.primary }}>
                              {exam.resultNo || exam.id.slice(0, 8)}
                            </span>
                            <span style={{ padding: "2px 8px", borderRadius: 4, background: C.accentLight, color: C.accent, fontSize: 11, fontWeight: 700 }}>
                              {exam.sectionLabel || exam.section}
                            </span>
                            <span style={{ fontSize: 11, color: C.muted }}>
                              {exam.time ? `• Recorded: ${exam.time}` : ""}
                            </span>
                          </div>

                          <button
                            onClick={() => onPrint && onPrint(exam)}
                            style={Btn("ghost", { height: 26, fontSize: 11, padding: "0 10px" })}
                          >
                            Print PDF Report
                          </button>
                        </div>

                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                          <thead>
                            <tr style={{ color: C.muted, fontSize: 10, fontWeight: 700, textTransform: "uppercase", background: "#fcfcfc", borderBottom: `1px solid ${C.border}` }}>
                              <th style={{ padding: "6px 12px", textAlign: "left" }}>Test Parameter</th>
                              <th style={{ padding: "6px 12px", textAlign: "center" }}>Result Value</th>
                              <th style={{ padding: "6px 12px", textAlign: "center" }}>Unit</th>
                              <th style={{ padding: "6px 12px", textAlign: "center" }}>Reference Range</th>
                              <th style={{ padding: "6px 12px", textAlign: "right" }}>Flag</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(exam.lines || []).map((line, lIdx) => (
                              <tr key={lIdx} style={{ borderBottom: lIdx === exam.lines.length - 1 ? "none" : `1px solid ${C.border}` }}>
                                <td style={{ padding: "8px 12px", fontWeight: 600, color: C.text }}>{line.testName}</td>
                                <td style={{ padding: "8px 12px", textAlign: "center", fontWeight: 700, color: line.flag === "HI" ? C.danger : line.flag === "LO" ? C.accent : C.text }}>
                                  {line.value || "—"}
                                </td>
                                <td style={{ padding: "8px 12px", textAlign: "center", color: C.muted }}>{line.unit || "—"}</td>
                                <td style={{ padding: "8px 12px", textAlign: "center", color: C.muted }}>{line.normalRange || line.normalText || "—"}</td>
                                <td style={{ padding: "8px 12px", textAlign: "right" }}>
                                  {line.flag ? (
                                    <span style={{ padding: "2px 6px", borderRadius: 4, fontSize: 10, fontWeight: 800, background: line.flag === "HI" ? C.dangerLight : C.accentLight, color: line.flag === "HI" ? C.danger : C.accent }}>
                                      {line.flag === "HI" ? "▲ HI" : "▼ LO"}
                                    </span>
                                  ) : (
                                    <span style={{ color: C.faint }}>—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </Card>
        </div>
      )}

    </div>
  );
}
