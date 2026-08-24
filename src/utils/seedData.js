import { db } from "./db.js";
import { getFlag } from "./helpers.jsx";

// 1. Five Specialized Requesting Physicians
export const MOCK_PHYSICIANS = [
  {
    id: "doc_santos",
    name: "Dr. Maria Clara C. Santos, MD",
    role: "Physician",
    licenseNo: "PRC-0084721",
    phone: "0917-812-3456",
    email: "dr.santos@hospital.com"
  },
  {
    id: "doc_reyes",
    name: "Dr. Jose Emmanuel L. Reyes, MD",
    role: "Physician",
    licenseNo: "PRC-0092145",
    phone: "0918-923-4567",
    email: "dr.reyes@hospital.com"
  },
  {
    id: "doc_gomez",
    name: "Dr. Antonio Miguel R. Gomez, MD",
    role: "Physician",
    licenseNo: "PRC-0076329",
    phone: "0920-345-6789",
    email: "dr.gomez@hospital.com"
  },
  {
    id: "doc_alcantara",
    name: "Dr. Teresa Veronica D. Alcantara, MD",
    role: "Physician",
    licenseNo: "PRC-0081290",
    phone: "0919-456-7890",
    email: "dr.alcantara@hospital.com"
  },
  {
    id: "doc_villanueva",
    name: "Dr. Ramon Francisco B. Villanueva, MD",
    role: "Physician",
    licenseNo: "PRC-0065412",
    phone: "0922-567-8901",
    email: "dr.villanueva@hospital.com"
  }
];

export const MOCK_LAB_STAFF = [
  {
    id: "path_garcia",
    name: "Dr. Roberto V. Garcia, MD, FPSP",
    role: "Pathologist",
    licenseNo: "PRC-0054321",
    phone: "0917-111-2222"
  },
  {
    id: "mt_delacruz",
    name: "Juan Dela Cruz, RMT",
    role: "Medical Technologist",
    licenseNo: "PRC-0067890",
    phone: "0918-333-4444"
  },
  {
    id: "mt_ramos",
    name: "Angelica Ramos, RMT",
    role: "Medical Technologist",
    licenseNo: "PRC-0071234",
    phone: "0920-555-6666"
  }
];

const FIRST_NAMES_M = [
  "Juan", "Jose", "Carlo", "Gabriel", "Joshua", "Mark", "Jayson", "Angelo", "Christian", "Paolo",
  "Rafael", "Miguel", "Danilo", "Eduardo", "Ramon", "Ferdinand", "Ricardo", "Kenneth", "Alden", "Jericho",
  "Francis", "Rodel", "Jonathan", "Christopher", "Dominic", "Vincent", "Emmanuel", "Renato", "Gerardo", "Ernesto"
];

const FIRST_NAMES_F = [
  "Maria", "Angelica", "Christine", "Princess", "Nicole", "Bea", "Kathryn", "Jasmine", "Camille", "Teresa",
  "Elena", "Patricia", "Rosario", "Divina", "Liza", "Carla", "Andrea", "Clarissa", "Giselle", "Maricel",
  "Rowena", "Bernadette", "Stephanie", "Charmaine", "Janice", "Maritess", "Corazon", "Lourdes", "Aileen", "Joy"
];

const LAST_NAMES = [
  "Santos", "Reyes", "Cruz", "Bautista", "Ocampo", "Garcia", "Mendoza", "Torres", "Tomas", "Andrada",
  "Castillo", "Flores", "Villanueva", "Ramos", "Castro", "Rivera", "Aquino", "Navarro", "Salazar", "Mercado",
  "De Leon", "Pascual", "Manalo", "Domingo", "Soriano", "Corpuz", "Valdez", "Guinto", "Del Rosario", "Alvarez"
];

const WARDS = ["OPD", "ER", "Room 101", "Room 102", "Room 205", "Room 304", "ICU", "Male Ward", "Female Ward", "Pediatric Ward", "OB-GYN"];

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min, max, decimals = 1) {
  const f = Math.random() * (max - min) + min;
  return parseFloat(f.toFixed(decimals));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function generateDob() {
  const ageYears = rand(2, 82);
  const now = new Date();
  const birthYear = now.getFullYear() - ageYears;
  const birthMonth = rand(1, 12);
  const birthDay = rand(1, 28);
  return `${birthYear}-${pad(birthMonth)}-${pad(birthDay)}`;
}

function generateTestTime() {
  const h = rand(6, 20);
  const m = rand(0, 59);
  const ap = h >= 12 ? "PM" : "AM";
  const hh = h % 12 || 12;
  return `${hh}:${pad(m)} ${ap}`;
}

// ─── CBC BUILDER ───
function buildCbcLines() {
  const isAbnormal = Math.random() < 0.35;
  const hgbVal = isAbnormal ? (Math.random() < 0.5 ? randFloat(8.5, 11.4) : randFloat(17.5, 19.5)) : randFloat(12.5, 16.5);
  const hctVal = parseFloat((hgbVal * 3.0 + randFloat(-1.5, 1.5)).toFixed(1));
  const wbcVal = isAbnormal ? (Math.random() < 0.5 ? randFloat(2.8, 4.8) : randFloat(10.8, 17.5)) : randFloat(5.5, 9.8);
  const pltVal = isAbnormal ? (Math.random() < 0.5 ? rand(90, 140) : rand(410, 550)) : rand(160, 380);

  const rawLines = [
    { testId: "hgb", testName: "Hemoglobin", groupName: "Complete Blood Count", value: String(hgbVal), unit: "g/dL", normalMin: 12, normalMax: 17, normalText: "12 – 17" },
    { testId: "hct", testName: "Hematocrit", groupName: "Complete Blood Count", value: String(hctVal), unit: "%", normalMin: 37, normalMax: 51, normalText: "37 – 51" },
    { testId: "rbc", testName: "RBC Count", groupName: "Complete Blood Count", value: String(randFloat(4.0, 5.5, 2)), unit: "x10⁶/µL", normalMin: 4.2, normalMax: 5.4, normalText: "4.2 – 5.4" },
    { testId: "wbc", testName: "WBC Count", groupName: "Complete Blood Count", value: String(wbcVal), unit: "x10³/µL", normalMin: 5, normalMax: 10, normalText: "5 – 10" },
    { testId: "plt", testName: "Platelet Count", groupName: "Complete Blood Count", value: String(pltVal), unit: "x10³/µL", normalMin: 150, normalMax: 400, normalText: "150 – 400" },
    { testId: "mcv", testName: "MCV", groupName: "Complete Blood Count", value: String(randFloat(82, 98)), unit: "fL", normalMin: 80, normalMax: 100, normalText: "80 – 100" },
    { testId: "mch", testName: "MCH", groupName: "Complete Blood Count", value: String(randFloat(27.5, 32.5)), unit: "pg", normalMin: 27, normalMax: 33, normalText: "27 – 33" },
    { testId: "mchc", testName: "MCHC", groupName: "Complete Blood Count", value: String(randFloat(32.5, 35.5)), unit: "g/dL", normalMin: 32, normalMax: 36, normalText: "32 – 36" },
    { testId: "seg", testName: "Segmenters", groupName: "Differential Count", value: String(rand(52, 68)), unit: "%", normalMin: 50, normalMax: 70, normalText: "50 – 70" },
    { testId: "lym", testName: "Lymphocytes", groupName: "Differential Count", value: String(rand(22, 38)), unit: "%", normalMin: 20, normalMax: 40, normalText: "20 – 40" },
    { testId: "mono", testName: "Monocytes", groupName: "Differential Count", value: String(rand(3, 7)), unit: "%", normalMin: 2, normalMax: 8, normalText: "2 – 8" },
    { testId: "eos", testName: "Eosinophils", groupName: "Differential Count", value: String(rand(1, 3)), unit: "%", normalMin: 1, normalMax: 4, normalText: "1 – 4" },
    { testId: "baso", testName: "Basophils", groupName: "Differential Count", value: String(rand(0, 1)), unit: "%", normalMin: 0, normalMax: 1, normalText: "0 – 1" }
  ];

  return rawLines.map((l) => ({
    ...l,
    normalRange: l.normalText,
    flag: getFlag(l, l.value),
    showUnit: true,
    showNormal: true,
    showFlag: true
  }));
}

// ─── BLOOD CHEMISTRY BUILDER ───
function buildChemLines() {
  const isHighSugar = Math.random() < 0.28;
  const isHighLipid = Math.random() < 0.32;
  const isHighKidney = Math.random() < 0.20;

  const fbsVal = isHighSugar ? rand(118, 240) : rand(74, 102);
  const tcholVal = isHighLipid ? rand(208, 310) : rand(140, 195);
  const trigVal = isHighLipid ? rand(158, 280) : rand(80, 145);
  const creatVal = isHighKidney ? randFloat(1.5, 3.2, 2) : randFloat(0.6, 1.2, 2);
  const bunVal = isHighKidney ? rand(42, 68) : rand(16, 36);
  const uricVal = isHighKidney ? randFloat(7.5, 9.8, 1) : randFloat(3.2, 6.8, 1);
  const sgptVal = Math.random() < 0.22 ? rand(45, 98) : rand(18, 38);

  const rawLines = [
    { testId: "fbs", testName: "Fasting Blood Sugar", groupName: "Blood Sugar", value: String(fbsVal), unit: "mg/dL", normalMin: 70, normalMax: 105, normalText: "70 – 105" },
    { testId: "tchol", testName: "Total Cholesterol", groupName: "Cardiac / Lipid Panel", value: String(tcholVal), unit: "mg/dL", normalMax: 200, normalText: "< 200" },
    { testId: "trig", testName: "Triglycerides", groupName: "Cardiac / Lipid Panel", value: String(trigVal), unit: "mg/dL", normalMax: 150, normalText: "< 150" },
    { testId: "hdl", testName: "HDL Cholesterol", groupName: "Cardiac / Lipid Panel", value: String(rand(38, 62)), unit: "mg/dL", normalMin: 36, normalMax: 60, normalText: "36 – 60" },
    { testId: "ldl", testName: "LDL Cholesterol", groupName: "Cardiac / Lipid Panel", value: String(rand(90, 145)), unit: "mg/dL", normalMax: 150, normalText: "< 150" },
    { testId: "bun", testName: "BUN", groupName: "Kidney Function", value: String(bunVal), unit: "mg/dL", normalMin: 15, normalMax: 39, normalText: "15 – 39" },
    { testId: "creat", testName: "Creatinine", groupName: "Kidney Function", value: String(creatVal), unit: "mg/dL", normalMin: 0.4, normalMax: 1.4, normalText: "0.4 – 1.4" },
    { testId: "uric", testName: "Uric Acid", groupName: "Kidney Function", value: String(uricVal), unit: "mg/dL", normalMin: 2.6, normalMax: 7.2, normalText: "2.6 – 7.2" },
    { testId: "sgpt", testName: "SGPT / ALT", groupName: "Liver Function", value: String(sgptVal), unit: "IU/L", normalMin: 0, normalMax: 41, normalText: "0 – 41" },
    { testId: "sodium", testName: "Sodium", groupName: "Electrolytes", value: String(rand(136, 144)), unit: "mmol/L", normalMin: 135, normalMax: 145, normalText: "135 – 145" },
    { testId: "potassium", testName: "Potassium", groupName: "Electrolytes", value: String(randFloat(3.6, 5.2, 1)), unit: "mmol/L", normalMin: 3.5, normalMax: 5.5, normalText: "3.5 – 5.5" },
    { testId: "hba1c", testName: "Glycated Hemoglobin (HbA1c)", groupName: "Other Tests", value: String(isHighSugar ? randFloat(6.8, 9.5, 1) : randFloat(4.8, 5.8, 1)), unit: "%", normalMin: 3.5, normalMax: 6.0, normalText: "3.5 – 6.0" }
  ];

  return rawLines.map((l) => ({
    ...l,
    normalRange: l.normalText,
    flag: getFlag(l, l.value),
    showUnit: true,
    showNormal: true,
    showFlag: true
  }));
}

// ─── URINALYSIS BUILDER ───
function buildUrinalysisLines() {
  const isUti = Math.random() < 0.25;

  return [
    { testId: "ucolor", testName: "Color", groupName: "Physical Examination", value: pick(["YELLOW", "LIGHT YELLOW", "STRAW", "AMBER"]), normalRange: "Yellow", showUnit: false, showNormal: false, showFlag: false },
    { testId: "utransp", testName: "Transparency", groupName: "Physical Examination", value: isUti ? pick(["SLIGHTLY HAZY", "HAZY", "CLOUDY"]) : "CLEAR", normalRange: "Clear", showUnit: false, showNormal: false, showFlag: false },
    { testId: "usp", testName: "Specific Gravity", groupName: "Physical Examination", value: pick(["1.010", "1.015", "1.020", "1.025"]), normalRange: "1.005 – 1.030", showUnit: false, showNormal: false, showFlag: false },
    { testId: "uph", testName: "pH", groupName: "Physical Examination", value: pick(["5.5", "6.0", "6.5", "7.0"]), normalRange: "4.6 – 8.0", showUnit: false, showNormal: false, showFlag: false },
    { testId: "uprot", testName: "Protein", groupName: "Chemical Examination", value: isUti ? pick(["Trace", "+", "++"]) : "Negative", normalRange: "Negative", showUnit: false, showNormal: false, showFlag: false },
    { testId: "ugluc", testName: "Glucose", groupName: "Chemical Examination", value: Math.random() < 0.15 ? "+" : "Negative", normalRange: "Negative", showUnit: false, showNormal: false, showFlag: false },
    { testId: "uketo", testName: "Ketone", groupName: "Chemical Examination", value: "Negative", normalRange: "Negative", showUnit: false, showNormal: false, showFlag: false },
    { testId: "ubld", testName: "Blood", groupName: "Chemical Examination", value: isUti ? pick(["+", "++", "Trace"]) : "Negative", normalRange: "Negative", showUnit: false, showNormal: false, showFlag: false },
    { testId: "uleuk", testName: "Leukocytes", groupName: "Chemical Examination", value: isUti ? pick(["+", "++", "+++"]) : "Negative", normalRange: "Negative", showUnit: false, showNormal: false, showFlag: false },
    { testId: "unitrite", testName: "Nitrite", groupName: "Chemical Examination", value: isUti ? pick(["Positive", "Negative"]) : "Negative", normalRange: "Negative", showUnit: false, showNormal: false, showFlag: false },
    { testId: "uwbc", testName: "Pus Cells", groupName: "Microscopic Examination", value: isUti ? pick(["10-15", "15-20", "25-30", ">50"]) : pick(["0-2", "1-3", "2-4"]), unit: "/hpf", normalRange: "0 – 5", showUnit: true, showNormal: false, showFlag: false },
    { testId: "urbc", testName: "Red Cells", groupName: "Microscopic Examination", value: isUti ? pick(["3-5", "5-8", "10-15"]) : pick(["0-1", "0-2"]), unit: "/hpf", normalRange: "0 – 3", showUnit: true, showNormal: false, showFlag: false },
    { testId: "uep", testName: "Epithelial Cells", groupName: "Microscopic Examination", value: pick(["FEW", "RARE", "MODERATE"]), unit: "/lpf", normalRange: "Few", showUnit: true, showNormal: false, showFlag: false },
    { testId: "ubact", testName: "Bacteria", groupName: "Microscopic Examination", value: isUti ? pick(["MODERATE", "ABUNDANT"]) : pick(["FEW", "RARE", "NONE"]), normalRange: "None", showUnit: false, showNormal: false, showFlag: false },
    { testId: "umucus", testName: "Mucus Thread", groupName: "Microscopic Examination", value: pick(["FEW", "RARE", "NONE"]), normalRange: "None", showUnit: false, showNormal: false, showFlag: false },
    { testId: "ucryst", testName: "Crystals", groupName: "Microscopic Examination", value: pick(["NONE", "AMORPHOUS - FEW", "CALCIUM OX - FEW", "URIC ACID - FEW"]), normalRange: "None", showUnit: false, showNormal: false, showFlag: false },
    { testId: "ucasts", testName: "Casts", groupName: "Microscopic Examination", value: pick(["NONE", "NONE", "HYALINE - RARE"]), unit: "/lpf", normalRange: "None", showUnit: true, showNormal: false, showFlag: false }
  ];
}

// ─── FECALYSIS BUILDER ───
function buildFecalysisLines() {
  const hasParasite = Math.random() < 0.12;

  return [
    { testId: "fcolor", testName: "Color", groupName: "Macroscopic", value: pick(["BROWN", "YELLOW BROWN", "DARK BROWN", "YELLOW"]), normalRange: "Brown", showUnit: false, showNormal: false, showFlag: false },
    { testId: "fconsist", testName: "Consistency", groupName: "Macroscopic", value: pick(["FORMED", "SOFT", "SEMI-FORMED", "MUSHY"]), normalRange: "Formed", showUnit: false, showNormal: false, showFlag: false },
    { testId: "fpus", testName: "Pus Cells", groupName: "Microscopic", value: pick(["0-1", "0-2", "1-3", "NONE"]), unit: "/hpf", normalRange: "None", showUnit: true, showNormal: false, showFlag: false },
    { testId: "frbc", testName: "Red Cells", groupName: "Microscopic", value: pick(["0-1", "NONE"]), unit: "/hpf", normalRange: "None", showUnit: true, showNormal: false, showFlag: false },
    { testId: "ffat", testName: "Fat Globules", groupName: "Microscopic", value: pick(["NONE", "FEW", "RARE"]), normalRange: "None", showUnit: false, showNormal: false, showFlag: false },
    { testId: "fascaris", testName: "Ascaris", groupName: "Parasitology", value: hasParasite && Math.random() < 0.4 ? "Seen: 1-2 /coverslip" : "NO OVA OF PARASITE SEEN", normalRange: "No Ova of Parasite Seen", showUnit: false, showNormal: false, showFlag: false },
    { testId: "ftrich", testName: "Trichuris", groupName: "Parasitology", value: hasParasite && Math.random() < 0.3 ? "Seen: 1-2 /coverslip" : "NO OVA OF PARASITE SEEN", normalRange: "No Ova of Parasite Seen", showUnit: false, showNormal: false, showFlag: false },
    { testId: "fhook", testName: "Hookworm", groupName: "Parasitology", value: "NO OVA OF PARASITE SEEN", normalRange: "No Ova of Parasite Seen", showUnit: false, showNormal: false, showFlag: false },
    { testId: "famoeba", testName: "Amoeba", groupName: "Parasitology", value: hasParasite && Math.random() < 0.3 ? "Cyst Seen" : "NONE SEEN", normalRange: "None Seen", showUnit: false, showNormal: false, showFlag: false },
    { testId: "fflagel", testName: "Flagellates", groupName: "Parasitology", value: "NONE", normalRange: "None", showUnit: false, showNormal: false, showFlag: false }
  ];
}

// ─── MASTER MOCK DATA SEEDER ───
export async function seedMockData(onProgress) {
  try {
    if (onProgress) onProgress("1/5: Registering 5 Physicians & Laboratory Staff...");

    // 1. Clear previous database state
    await db.results.clear();
    await db.patients.clear();
    await db.staff.bulkPut([...MOCK_PHYSICIANS, ...MOCK_LAB_STAFF]);

    if (onProgress) onProgress("2/5: Creating Master Patient Directory with Regular Cohorts...");

    // 2. Build Patient Directory:
    // • Pool A: 120 "Chronic / Frequent" regulars who return every 2–4 weeks
    // • Pool B: 300 "Semi-Regular" patients who return every 1–2 months
    // • Pool C: 600 "Occasional / Acute" patients
    const mockPatients = [];
    const TOTAL_UNIQUE_PATIENTS = 1020;

    for (let i = 1; i <= TOTAL_UNIQUE_PATIENTS; i++) {
      const isMale = Math.random() < 0.5;
      const fn = pick(isMale ? FIRST_NAMES_M : FIRST_NAMES_F);
      const ln = pick(LAST_NAMES);
      const pid = `PT-${String(i).padStart(5, "0")}`;
      const dob = generateDob();

      mockPatients.push({
        id: `p_mock_${i}`,
        pid,
        mrn: pid,
        name: `${ln}, ${fn}`,
        dob,
        age: "",
        gender: isMale ? "Male" : "Female",
        phone: `09${rand(15, 99)}-${rand(100, 999)}-${rand(1000, 9999)}`,
        address: `Brgy. ${rand(1, 24)}, Dumaguete City, Negros Oriental`,
        primaryDoctor: pick(MOCK_PHYSICIANS)
      });
    }

    const frequentPool = mockPatients.slice(0, 120);     // frequent patients
    const semiRegularPool = mockPatients.slice(120, 420); // semi-regular patients
    const occasionalPool = mockPatients.slice(420);       // occasional patients

    for (let i = 0; i < mockPatients.length; i += 500) {
      await db.patients.bulkPut(mockPatients.slice(i, i + 500));
    }

    if (onProgress) onProgress("3/5: Generating Daily Referral Census from August 2025 to Today (~50/day)...");

    // 3. Calendar-driven generation from Aug 1, 2025 to Today
    const startDate = new Date(2025, 7, 1); // Aug 1, 2025 (month index 7)
    const endDate = new Date();             // Current day
    const allResults = [];
    let resultSeq = 1;

    const sectionsPool = [
      { section: "hematology", label: "Hematology", builder: buildCbcLines },
      { section: "hematology", label: "Hematology", builder: buildCbcLines },
      { section: "bloodchem", label: "Blood Chemistry", builder: buildChemLines },
      { section: "bloodchem", label: "Blood Chemistry", builder: buildChemLines },
      { section: "urinalysis", label: "Urinalysis", builder: buildUrinalysisLines },
      { section: "fecalysis", label: "Fecalysis", builder: buildFecalysisLines }
    ];

    const cur = new Date(startDate);
    while (cur <= endDate) {
      const dateStr = `${cur.getFullYear()}-${pad(cur.getMonth() + 1)}-${pad(cur.getDate())}`;
      const dayOfWeek = cur.getDay(); // 0 is Sunday

      // Target ~50 exams/day (weekdays: 48-56, weekends: 36-45)
      const dailyTarget = (dayOfWeek === 0 || dayOfWeek === 6) ? rand(36, 45) : rand(48, 56);

      for (let d = 0; d < dailyTarget; d++) {
        // Patient selection logic to ensure same recurring patients across days
        const roll = Math.random();
        let patient;
        if (roll < 0.60) {
          patient = pick(frequentPool);    // 60% repeat regular patient
        } else if (roll < 0.88) {
          patient = pick(semiRegularPool); // 28% semi-regular patient
        } else {
          patient = pick(occasionalPool);  // 12% occasional patient
        }

        const doctor = patient.primaryDoctor || pick(MOCK_PHYSICIANS);
        const medtech = pick(MOCK_LAB_STAFF.filter((s) => s.role === "Medical Technologist"));
        const pathologist = MOCK_LAB_STAFF[0];
        const secChoice = pick(sectionsPool);
        const timeStr = generateTestTime();
        const lines = secChoice.builder();

        allResults.push({
          id: `res_mock_${resultSeq}`,
          resultNo: `RES-${String(resultSeq).padStart(5, "0")}`,
          patientId: patient.id,
          patientName: patient.name,
          patientMrn: patient.mrn,
          section: secChoice.section,
          sectionLabel: secChoice.label,
          date: dateStr,
          time: timeStr,
          ward: pick(WARDS),
          physician: doctor.name,
          medtech: medtech.name,
          medtechLic: medtech.licenseNo,
          pathologist: pathologist.name,
          pathologistLic: pathologist.licenseNo,
          validatedBy: "Dr. Roberto V. Garcia, MD, FPSP",
          validatedByLic: "PRC-0054321",
          remarks: Math.random() < 0.20 ? "Regular clinical follow-up examination." : "",
          remark: Math.random() < 0.20 ? "Regular clinical follow-up examination." : "",
          lines,
          printed: Math.random() < 0.70,
          createdAt: `${dateStr}T${pad(rand(7, 18))}:${pad(rand(0, 59))}:00.000Z`
        });

        resultSeq++;
      }

      // Next calendar day
      cur.setDate(cur.getDate() + 1);
    }

    if (onProgress) onProgress(`4/5: Writing ${allResults.length.toLocaleString()} records into IndexedDB...`);

    // 4. Chunked Insertion for Zero UI Freeze
    for (let i = 0; i < allResults.length; i += 1000) {
      await db.results.bulkPut(allResults.slice(i, i + 1000));
      if (onProgress && i % 4000 === 0) {
        onProgress(`Writing records (${i.toLocaleString()} / ${allResults.length.toLocaleString()})...`);
      }
    }

    if (onProgress) onProgress("5/5: Finalizing database indices...");

    return {
      physiciansCount: MOCK_PHYSICIANS.length,
      patientsCount: mockPatients.length,
      resultsCount: allResults.length
    };
  } catch (err) {
    console.error("Error generating daily mock data:", err);
    throw err;
  }
}

// Global browser DevTools console execution helper
if (typeof window !== "undefined") {
  window.seedMedLIMS = async () => {
    console.log("Generating calendar-driven mock data from Aug 2025 to Today (~50/day with repeat patients)...");
    const res = await seedMockData((msg) => console.log(msg));
    console.log(`Generated ${res.resultsCount.toLocaleString()} tests across ${res.patientsCount.toLocaleString()} patients! Reloading...`);
    window.location.reload();
    return res;
  };
}
