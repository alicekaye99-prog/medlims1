import React, { useState, useRef, useEffect } from "react";
import { C, Btn, inp, Field, Card, CardHead, uid } from "../../utils/helpers.jsx";
import { SECTIONS, DEFAULT_TESTS } from "../../constants/data.js";
import { Icon } from "../common/Icons.jsx";

export function ParametersView({ tests = {}, onSave, onShowDialog }) {
  const [local, setLocal] = useState(() => JSON.parse(JSON.stringify(tests || DEFAULT_TESTS)));
  const [sec, setSec] = useState("hematology");
  const [modalTest, setModalTest] = useState(null);
  const [newGroup, setNewGroup] = useState("");
  const [draggedItem, setDraggedItem] = useState(null);
  const [flash, setFlash] = useState(false);

  const groups = local[sec] || [];
  const localRef = useRef(local);
  localRef.current = local;

  useEffect(() => {
    return () => {
      onSave(localRef.current);
    };
  }, [onSave]);

  const save = (updatedLocal) => {
    const dataToSave = updatedLocal || local;
    onSave(dataToSave);
    setFlash(true);
    setTimeout(() => setFlash(false), 2000);
  };

  const reset = () => {
    const doReset = () => {
      setLocal((prev) => {
        const u = { ...prev, [sec]: JSON.parse(JSON.stringify(DEFAULT_TESTS[sec] || [])) };
        save(u);
        return u;
      });
    };

    if (onShowDialog) {
      onShowDialog({
        title: "Reset Section Parameters?",
        message: `Are you sure you want to reset all parameters in "${SECTIONS.find(s => s.id === sec)?.label || sec}" to factory defaults? Any custom parameters will be replaced.`,
        type: "confirm",
        onConfirm: doReset
      });
    } else if (confirm("Reset parameters for this section to default configuration?")) {
      doReset();
    }
  };

  const addGroup = () => {
    if (!newGroup.trim()) return;
    const grpName = newGroup.trim();
    if (groups.find((g) => g.group.toLowerCase() === grpName.toLowerCase())) {
      if (onShowDialog) {
        onShowDialog({ title: "Duplicate Group", message: `A group named "${grpName}" already exists in this section.` });
      } else {
        alert(`A group named "${grpName}" already exists.`);
      }
      return;
    }
    const updated = { ...local, [sec]: [...groups, { group: grpName, tests: [] }] };
    setLocal(updated);
    save(updated);
    setNewGroup("");
  };

  const delGroup = (gi) => {
    const grp = groups[gi];
    const doDelete = () => {
      const updated = { ...local, [sec]: (local[sec] || []).filter((_, i) => i !== gi) };
      setLocal(updated);
      save(updated);
    };

    if (onShowDialog) {
      onShowDialog({
        title: "Delete Test Group?",
        message: `Delete group "${grp?.group || "Group"}" and all its (${grp?.tests?.length || 0}) test parameters? This action cannot be undone.`,
        type: "confirm",
        onConfirm: doDelete
      });
    } else if (confirm("Delete this test group and all its parameters?")) {
      doDelete();
    }
  };

  const moveTest = (gi, ti, direction) => {
    const grps = local[sec] || [];
    const grp = grps[gi];
    if (!grp) return;

    const targetIdx = direction === "up" ? ti - 1 : ti + 1;
    if (targetIdx < 0 || targetIdx >= grp.tests.length) return;

    const newTests = [...grp.tests];
    const [moved] = newTests.splice(ti, 1);
    newTests.splice(targetIdx, 0, moved);

    const updated = {
      ...local,
      [sec]: grps.map((g, i) => (i === gi ? { ...g, tests: newTests } : g)),
    };
    setLocal(updated);
    save(updated);
  };

  const handleDragStart = (e, gi, ti) => {
    setDraggedItem({ gi, ti });
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e, targetGi, targetTi) => {
    e.preventDefault();
    if (!draggedItem) return;
    if (draggedItem.gi !== targetGi) return;

    if (draggedItem.ti !== targetTi) {
      const grps = local[sec] || [];
      const grp = grps[targetGi];
      if (!grp) return;

      const newTests = [...grp.tests];
      const [moved] = newTests.splice(draggedItem.ti, 1);
      newTests.splice(targetTi, 0, moved);

      const updated = {
        ...local,
        [sec]: grps.map((g, i) => (i === targetGi ? { ...g, tests: newTests } : g)),
      };
      setLocal(updated);
      save(updated);
    }
    setDraggedItem(null);
  };

  const delTest = (gi, ti) => {
    const grp = groups[gi];
    const t = grp?.tests?.[ti];

    const doDelete = () => {
      const updated = {
        ...local,
        [sec]: (local[sec] || []).map((g, i) => (i === gi ? { ...g, tests: g.tests.filter((_, j) => j !== ti) } : g)),
      };
      setLocal(updated);
      save(updated);
    };

    if (onShowDialog) {
      onShowDialog({
        title: "Delete Parameter?",
        message: `Are you sure you want to delete "${t?.name || "this parameter"}"?`,
        type: "confirm",
        onConfirm: doDelete
      });
    } else if (confirm(`Are you sure you want to delete "${t?.name || "this parameter"}"?`)) {
      doDelete();
    }
  };

  const handleOpenAdd = (defaultGi = 0) => {
    if (groups.length === 0) {
      const initialGroups = [{ group: "General Parameters", tests: [] }];
      const updated = { ...local, [sec]: initialGroups };
      setLocal(updated);
      save(updated);
      defaultGi = 0;
    }

    const isExempt = sec === "urinalysis" || sec === "fecalysis";

    setModalTest({
      isNew: true,
      gi: defaultGi,
      targetGi: defaultGi,
      test: {
        id: "t_" + uid(),
        name: "",
        unit: "",
        normalMin: "",
        normalMax: "",
        normalText: "",
        inputType: "text",
        options: [],
        brands: [],
        showBrand: false,
        showCount: false,
        showUnit: true,
        showNormal: true,
        showFlag: !isExempt,
      }
    });
  };

  const handleOpenEdit = (gi, ti) => {
    const t = groups[gi]?.tests?.[ti];
    if (!t) return;

    setModalTest({
      isNew: false,
      gi,
      ti,
      targetGi: gi,
      test: JSON.parse(JSON.stringify({
        ...t,
        options: Array.isArray(t.options) ? [...t.options] : [],
        brands: Array.isArray(t.brands) ? [...t.brands] : [],
        inputType: t.inputType || ((t.options && t.options.length > 0) ? "dropdown" : "text"),
        showUnit: t.showUnit !== false,
        showNormal: t.showNormal !== false,
        showFlag: t.showFlag !== false,
        showBrand: !!t.showBrand,
        showCount: !!t.showCount,
      }))
    });
  };

  const handleSaveModalTest = (savedData) => {
    const { isNew, gi, ti, targetGi, newGroupName, test } = savedData;
    let grps = [...(local[sec] || [])];

    let destGi = targetGi;
    if (destGi === "__new__") {
      const gName = (newGroupName || "New Group").trim();
      const existingIdx = grps.findIndex(g => g.group.toLowerCase() === gName.toLowerCase());
      if (existingIdx >= 0) {
        destGi = existingIdx;
      } else {
        grps.push({ group: gName, tests: [] });
        destGi = grps.length - 1;
      }
    } else {
      destGi = parseInt(destGi, 10);
      if (isNaN(destGi) || destGi < 0 || destGi >= grps.length) destGi = 0;
    }

    if (isNew) {
      grps = grps.map((g, i) => (i === destGi ? { ...g, tests: [...g.tests, test] } : g));
    } else {
      if (gi !== destGi) {
        grps = grps.map((g, i) => {
          if (i === gi) {
            return { ...g, tests: g.tests.filter((_, j) => j !== ti) };
          }
          if (i === destGi) {
            return { ...g, tests: [...g.tests, test] };
          }
          return g;
        });
      } else {
        grps = grps.map((g, i) => (i === gi ? { ...g, tests: g.tests.map((t, j) => (j === ti ? test : t)) } : g));
      }
    }

    const updated = { ...local, [sec]: grps };
    setLocal(updated);
    save(updated);
    setModalTest(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card style={{ padding: "16px 20px", background: "#fff", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: C.accentLight, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Icon name="parameters" size={22} color={C.accent} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16, color: C.text }}>Test Parameter & Reference Configurations</div>
            <div style={{ fontSize: 11.5, color: C.muted }}>Configure test parameters, dropdown options, auto-flagging bounds, and drag to reorder test sequences</div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button style={Btn("ghost", { height: 36, fontSize: 12 })} onClick={reset}>↺ Reset Factory Defaults</button>
          <button style={Btn(flash ? "success" : "accent", { height: 36, fontSize: 12 })} onClick={() => save()}>
            {flash ? "✓ Saved Changes!" : "💾 Save Changes"}
          </button>
        </div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 16 }}>
        <Card style={{ alignSelf: "start" }}>
          <CardHead title="Laboratory Sections" icon={<Icon name="parameters" size={16} color={C.accent} />} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            {SECTIONS.map((s) => {
              const count = (local[s.id] || []).reduce((sum, g) => sum + (g.tests?.length || 0), 0);
              const isActive = sec === s.id;

              return (
                <div
                  key={s.id}
                  onClick={() => { setSec(s.id); }}
                  style={{
                    padding: "12px 14px",
                    cursor: "pointer",
                    borderBottom: `1px solid ${C.border}`,
                    background: isActive ? C.accentLight : "#fff",
                    borderLeft: isActive ? `4px solid ${C.accent}` : "4px solid transparent",
                    fontSize: 12.5,
                    color: isActive ? C.accent : C.text,
                    fontWeight: isActive ? 700 : 500,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    transition: "all .15s ease"
                  }}
                >
                  <span>{s.label}</span>
                  <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 10, background: isActive ? C.accentMid : C.surface, color: isActive ? C.primary : C.muted, fontWeight: 700 }}>
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Card style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flex: 1, minWidth: 260 }}>
              <span style={{ fontSize: 11, color: C.muted, fontWeight: 700, whiteSpace: "nowrap" }}>NEW GROUP:</span>
              <input
                value={newGroup}
                onChange={(e) => setNewGroup(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") addGroup(); }}
                style={inp({ flex: 1, height: 34 })}
                placeholder="Enter group name (e.g. Lipid Profile, Electrolytes)..."
              />
              <button style={Btn("ghost", { height: 34, fontSize: 12 })} onClick={addGroup}>+ Add Group</button>
            </div>

            <button
              onClick={() => handleOpenAdd(0)}
              style={Btn("accent", { height: 36, fontSize: 12.5, padding: "0 16px" })}
            >
              ➕ Add New Parameter
            </button>
          </Card>

          {groups.length === 0 && (
            <Card style={{ padding: 40, textAlign: "center", color: C.muted }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>No parameter groups in this section yet.</div>
              <div style={{ fontSize: 12, marginBottom: 16 }}>Click below to create your first parameter and group.</div>
              <button onClick={() => handleOpenAdd(0)} style={Btn("accent")}>➕ Add Parameter</button>
            </Card>
          )}

          {groups.map((grp, gi) => (
            <Card key={gi}>
              <div style={{ padding: "10px 14px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", background: C.surface }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1 }}>
                  <Icon name="parameters" size={16} color={C.accent} />
                  <input
                    value={grp.group}
                    onChange={(e) => {
                      const newName = e.target.value;
                      const updated = { ...local, [sec]: (local[sec] || []).map((g, i) => (i === gi ? { ...g, group: newName } : g)) };
                      setLocal(updated);
                    }}
                    onBlur={() => save()}
                    style={{ fontWeight: 700, fontSize: 13.5, color: C.primary, background: "transparent", border: "none", borderBottom: `1.5px dashed ${C.accent}`, outline: "none", padding: "2px 4px", flex: 1, marginRight: 12, fontFamily: "inherit" }}
                    placeholder="Group name..."
                  />
                  <span style={{ fontSize: 11, color: C.muted, marginRight: 8 }}>({grp.tests?.length || 0} items)</span>
                </div>

                <div style={{ display: "flex", gap: 8 }}>
                  <button style={Btn("ghost", { fontSize: 11, height: 28, padding: "0 10px" })} onClick={() => handleOpenAdd(gi)}>
                    ＋ Add to Group
                  </button>
                  <button style={Btn("danger", { fontSize: 11, height: 28, padding: "0 10px" })} onClick={() => delGroup(gi)}>
                    ✕ Delete Group
                  </button>
                </div>
              </div>

              {grp.tests.length === 0 ? (
                <div style={{ padding: "16px 14px", color: C.faint, fontSize: 12, fontStyle: "italic", textAlign: "center" }}>
                  No parameters in this group yet. Click <strong>＋ Add to Group</strong> above.
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: "#f8fafc", borderBottom: `1px solid ${C.border}`, color: C.muted, fontSize: 10.5, fontWeight: 700, textTransform: "uppercase" }}>
                        <th style={{ padding: "8px 10px", width: 55, textAlign: "center" }}>Order</th>
                        <th style={{ padding: "8px 12px", textAlign: "left" }}>Parameter Name</th>
                        <th style={{ padding: "8px 12px", textAlign: "left" }}>Unit</th>
                        <th style={{ padding: "8px 12px", textAlign: "left" }}>Reference Range / Text</th>
                        <th style={{ padding: "8px 12px", textAlign: "left" }}>Input Format & Dropdown Options</th>
                        <th style={{ padding: "8px 12px", textAlign: "center" }}>Features</th>
                        <th style={{ padding: "8px 12px", textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {grp.tests.map((t, ti) => {
                        const isDropdown = t.inputType === "dropdown" || (Array.isArray(t.options) && t.options.length > 0);
                        const optionsList = Array.isArray(t.options) ? t.options : [];
                        
                        let refRangeStr = "—";
                        if (t.normalText) {
                          refRangeStr = t.normalText;
                        } else if (t.normalMin !== undefined && t.normalMax !== undefined) {
                          refRangeStr = `${t.normalMin} – ${t.normalMax}`;
                        } else if (t.normalMin !== undefined) {
                          refRangeStr = `≥ ${t.normalMin}`;
                        } else if (t.normalMax !== undefined) {
                          refRangeStr = `≤ ${t.normalMax}`;
                        }

                        return (
                          <tr
                            key={t.id || ti}
                            draggable
                            onDragStart={(e) => handleDragStart(e, gi, ti)}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, gi, ti)}
                            style={{
                              borderBottom: `1px solid ${C.border}`,
                              background: "#fff",
                              cursor: "grab",
                            }}
                          >
                            <td style={{ padding: "6px", textAlign: "center" }}>
                              <div style={{ display: "flex", gap: 2, justifyContent: "center" }}>
                                <button
                                  disabled={ti === 0}
                                  onClick={() => moveTest(gi, ti, "up")}
                                  style={{
                                    border: `1px solid ${C.border}`,
                                    background: ti === 0 ? "#f1f5f9" : "#fff",
                                    color: ti === 0 ? C.faint : C.primary,
                                    borderRadius: 4,
                                    width: 22,
                                    height: 22,
                                    fontSize: 10,
                                    fontWeight: 800,
                                    cursor: ti === 0 ? "not-allowed" : "pointer",
                                  }}
                                  title="Move Parameter Up"
                                >
                                  ▲
                                </button>
                                <button
                                  disabled={ti === grp.tests.length - 1}
                                  onClick={() => moveTest(gi, ti, "down")}
                                  style={{
                                    border: `1px solid ${C.border}`,
                                    background: ti === grp.tests.length - 1 ? "#f1f5f9" : "#fff",
                                    color: ti === grp.tests.length - 1 ? C.faint : C.primary,
                                    borderRadius: 4,
                                    width: 22,
                                    height: 22,
                                    fontSize: 10,
                                    fontWeight: 800,
                                    cursor: ti === grp.tests.length - 1 ? "not-allowed" : "pointer",
                                  }}
                                  title="Move Parameter Down"
                                >
                                  ▼
                                </button>
                              </div>
                            </td>

                            <td style={{ padding: "8px 12px", fontWeight: 600, color: C.text }}>
                              <span style={{ color: C.faint, marginRight: 6, cursor: "grab" }}>⋮⋮</span>
                              {t.name}
                            </td>

                            <td style={{ padding: "8px 12px", color: C.muted }}>{t.unit || "—"}</td>

                            <td style={{ padding: "8px 12px", color: C.text, fontWeight: 500 }}>
                              {refRangeStr}
                            </td>

                            <td style={{ padding: "8px 12px", maxWidth: 280 }}>
                              {isDropdown ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 6, background: C.accentLight, color: C.accent, fontSize: 10.5, fontWeight: 700, width: "fit-content" }}>
                                    ▾ Dropdown ({optionsList.length} options)
                                  </span>
                                  {optionsList.length > 0 && (
                                    <div style={{ fontSize: 10.5, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={optionsList.join(", ")}>
                                      {optionsList.slice(0, 5).join(", ")}{optionsList.length > 5 ? ` +${optionsList.length - 5} more` : ""}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span style={{ padding: "2px 8px", borderRadius: 6, background: C.surface, border: `1px solid ${C.border}`, fontSize: 10.5, fontWeight: 600, color: C.muted }}>
                                  ✏ Manual Text
                                </span>
                              )}
                            </td>

                            <td style={{ padding: "8px 12px", textAlign: "center" }}>
                              <div style={{ display: "flex", gap: 4, justifyContent: "center", flexWrap: "wrap" }}>
                                {t.showFlag !== false && (
                                  <span style={{ padding: "1px 6px", borderRadius: 4, background: "#eff6ff", color: "#1d4ed8", fontSize: 9.5, fontWeight: 700, border: "1px solid #bfdbfe" }} title="Auto-flagging for HIGH/LOW values enabled">
                                    Auto Flag
                                  </span>
                                )}
                                {t.showCount && (
                                  <span style={{ padding: "1px 6px", borderRadius: 4, background: "#f5f3ff", color: "#6d28d9", fontSize: 9.5, fontWeight: 700, border: "1px solid #ddd6fe" }} title="Has secondary counter input">
                                    # Count
                                  </span>
                                )}
                                {t.showBrand && (
                                  <span style={{ padding: "1px 6px", borderRadius: 4, background: "#f0fdf4", color: "#15803d", fontSize: 9.5, fontWeight: 700, border: "1px solid #bbf7d0" }} title="Has Kit Brand dropdown">
                                    Brand ({(t.brands || []).length})
                                  </span>
                                )}
                                {!t.showUnit && (
                                  <span style={{ padding: "1px 5px", borderRadius: 4, background: "#fef2f2", color: "#b91c1c", fontSize: 9 }} title="Unit hidden on PDF">
                                    No Unit
                                  </span>
                                )}
                              </div>
                            </td>

                            <td style={{ padding: "8px 12px", textAlign: "right" }}>
                              <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                                <button style={Btn("ghost", { fontSize: 11, height: 28, padding: "0 10px" })} onClick={() => handleOpenEdit(gi, ti)}>
                                  Edit & Options
                                </button>
                                <button style={Btn("danger", { fontSize: 11, height: 28, padding: "0 10px" })} onClick={() => delTest(gi, ti)}>
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>

      {modalTest && (
        <ParameterFormModal
          data={modalTest}
          groups={groups}
          sectionName={SECTIONS.find((s) => s.id === sec)?.label || sec}
          onSave={handleSaveModalTest}
          onClose={() => setModalTest(null)}
        />
      )}
    </div>
  );
}

function ParameterFormModal({ data, groups = [], sectionName, onSave, onClose }) {
  const { isNew, gi, ti, targetGi: initialTargetGi, test: initialTest } = data;

  const [name, setName] = useState(initialTest.name || "");
  const [unit, setUnit] = useState(initialTest.unit || "");
  const [normalMin, setNormalMin] = useState(initialTest.normalMin !== undefined && initialTest.normalMin !== null ? String(initialTest.normalMin) : "");
  const [normalMax, setNormalMax] = useState(initialTest.normalMax !== undefined && initialTest.normalMax !== null ? String(initialTest.normalMax) : "");
  const [normalText, setNormalText] = useState(initialTest.normalText || "");
  const [inputType, setInputType] = useState(initialTest.inputType || (initialTest.options?.length ? "dropdown" : "text"));
  const [options, setOptions] = useState(Array.isArray(initialTest.options) ? [...initialTest.options] : []);
  const [optInput, setOptInput] = useState("");

  const [showBrand, setShowBrand] = useState(!!initialTest.showBrand);
  const [brands, setBrands] = useState(Array.isArray(initialTest.brands) ? [...initialTest.brands] : []);
  const [brandInput, setBrandInput] = useState("");

  const [showCount, setShowCount] = useState(!!initialTest.showCount);
  const [showUnit, setShowUnit] = useState(initialTest.showUnit !== false);
  const [showNormal, setShowNormal] = useState(initialTest.showNormal !== false);
  const [showFlag, setShowFlag] = useState(initialTest.showFlag !== false);

  const [targetGroup, setTargetGroup] = useState(initialTargetGi !== undefined ? initialTargetGi : gi || 0);
  const [newGroupName, setNewGroupName] = useState("");

  const handleAddOption = (optToAdd = null) => {
    const val = (optToAdd !== null ? optToAdd : optInput).trim();
    if (!val) return;
    if (options.includes(val)) {
      setOptInput("");
      return;
    }
    setOptions([...options, val]);
    setOptInput("");
  };

  const handleRemoveOption = (indexToRemove) => {
    setOptions(options.filter((_, idx) => idx !== indexToRemove));
  };

  const handleClearOptions = () => {
    setOptions([]);
  };

  const applyPreset = (presetList) => {
    const combined = [...new Set([...options, ...presetList])];
    setOptions(combined);
  };

  const handleAddBrand = () => {
    const val = brandInput.trim();
    if (!val) return;
    if (!brands.includes(val)) {
      setBrands([...brands, val]);
    }
    setBrandInput("");
  };

  const handleRemoveBrand = (indexToRemove) => {
    setBrands(brands.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Parameter name is required.");
      return;
    }

    if (inputType === "dropdown" && options.length === 0) {
      if (!confirm("This parameter is set to Dropdown Format but has no options configured. Would you like to save it anyway?")) {
        return;
      }
    }

    let parsedMin = normalMin.trim() !== "" ? normalMin.trim() : undefined;
    let parsedMax = normalMax.trim() !== "" ? normalMax.trim() : undefined;
    let computedText = normalText.trim();

    // Auto-derive min/max if text is provided, or auto-derive text if min/max are provided
    if (computedText && (parsedMin === undefined || parsedMax === undefined)) {
      const rangeM = computedText.match(/(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)/i);
      if (rangeM) {
        if (parsedMin === undefined) parsedMin = rangeM[1];
        if (parsedMax === undefined) parsedMax = rangeM[2];
      } else {
        const lessM = computedText.match(/(?:<=|≤|<|up\s+to|below|under|less\s+than)\s*(-?\d+(?:\.\d+)?)/i);
        if (lessM && parsedMax === undefined) parsedMax = lessM[1];
        const greaterM = computedText.match(/(?:>=|≥|>|above|over|greater\s+than)\s*(-?\d+(?:\.\d+)?)/i);
        if (greaterM && parsedMin === undefined) parsedMin = greaterM[1];
      }
    } else if (!computedText && (parsedMin !== undefined || parsedMax !== undefined)) {
      if (parsedMin !== undefined && parsedMax !== undefined) {
        computedText = `${parsedMin} – ${parsedMax}`;
      } else if (parsedMin !== undefined) {
        computedText = `≥ ${parsedMin}`;
      } else if (parsedMax !== undefined) {
        computedText = `< ${parsedMax}`;
      }
    }

    const finalTest = {
      ...initialTest,
      name: name.trim(),
      unit: unit.trim(),
      normalMin: parsedMin,
      normalMax: parsedMax,
      normalText: computedText,
      inputType: inputType,
      options: inputType === "dropdown" ? options : undefined,
      brands: showBrand ? brands : [],
      showBrand: !!showBrand,
      showCount: !!showCount,
      showUnit: !!showUnit,
      showNormal: !!showNormal,
      showFlag: !!showFlag,
    };

    onSave({
      isNew,
      gi,
      ti,
      targetGi: targetGroup,
      newGroupName,
      test: finalTest,
    });
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.65)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 2000, padding: 16 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 650, maxHeight: "92vh", display: "flex", flexDirection: "column", background: "#fff", borderRadius: 12, overflow: "hidden", boxShadow: "0 25px 60px rgba(0,0,0,0.3)" }}>
        
        <div style={{ padding: "16px 20px", background: C.primary, color: "#fff", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Icon name="parameters" size={20} color="#fff" />
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                {isNew ? `Add Parameter to ${sectionName}` : `Edit Parameter: ${initialTest.name || "Test"}`}
              </div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.7)" }}>Configure reference values, input formats, auto-flagging, and options</div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: "#fff", fontSize: 18, cursor: "pointer" }}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16, overflowY: "auto", flex: 1 }}>
          <div style={{ display: "grid", gridTemplateColumns: targetGroup === "__new__" ? "1fr 1fr" : "1fr", gap: 12 }}>
            <Field label="Target Parameter Group *">
              <select value={targetGroup} onChange={(e) => setTargetGroup(e.target.value)} style={inp({ width: "100%", fontWeight: 600 })}>
                {groups.map((g, idx) => (
                  <option key={idx} value={idx}>{g.group}</option>
                ))}
                <option value="__new__">＋ Create New Group...</option>
              </select>
            </Field>

            {targetGroup === "__new__" && (
              <Field label="New Group Name *">
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Enter new group name..."
                  style={inp({ width: "100%", fontWeight: 600 })}
                  required
                  autoFocus
                />
              </Field>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 12 }}>
            <Field label="Parameter Name *">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Fasting Blood Sugar / Prothrombin Time / TSH"
                style={inp({ width: "100%", fontWeight: 700, fontSize: 13.5 })}
                required
                autoFocus={targetGroup !== "__new__"}
              />
            </Field>

            <Field label="Unit of Measurement">
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. mg/dL, %, sec, mIU/L"
                style={inp({ width: "100%" })}
              />
            </Field>
          </div>

          <div style={{ padding: 14, background: C.surface, borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase" }}>
              Reference Range & Auto-Flagging Bounds
            </span>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.5fr", gap: 10 }}>
              <Field label="Normal Min">
                <input
                  type="text"
                  value={normalMin}
                  onChange={(e) => setNormalMin(e.target.value)}
                  placeholder="e.g. 70"
                  style={inp({ width: "100%" })}
                />
              </Field>

              <Field label="Normal Max">
                <input
                  type="text"
                  value={normalMax}
                  onChange={(e) => setNormalMax(e.target.value)}
                  placeholder="e.g. 105"
                  style={inp({ width: "100%" })}
                />
              </Field>

              <Field label="Reference Display Text">
                <input
                  type="text"
                  value={normalText}
                  onChange={(e) => setNormalText(e.target.value)}
                  placeholder="e.g. 70 – 105 or < 200"
                  style={inp({ width: "100%" })}
                />
              </Field>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase" }}>
              Result Entry Format *
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <button
                type="button"
                onClick={() => setInputType("text")}
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: `2px solid ${inputType === "text" ? C.accent : C.border}`,
                  background: inputType === "text" ? C.accentLight : "#fff",
                  color: inputType === "text" ? C.accent : C.text,
                  fontWeight: inputType === "text" ? 700 : 500,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontSize: 13,
                }}
              >
                <span>✏ Manual Text Typing</span>
              </button>

              <button
                type="button"
                onClick={() => setInputType("dropdown")}
                style={{
                  padding: "10px 14px",
                  borderRadius: 8,
                  border: `2px solid ${inputType === "dropdown" ? C.accent : C.border}`,
                  background: inputType === "dropdown" ? C.accentLight : "#fff",
                  color: inputType === "dropdown" ? C.accent : C.text,
                  fontWeight: inputType === "dropdown" ? 700 : 500,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontSize: 13,
                }}
              >
                <span>▾ Dropdown Menu List</span>
              </button>
            </div>
          </div>

          {inputType === "dropdown" && (
            <div style={{ padding: 14, background: "#f0fdf4", borderRadius: 8, border: "1.5px solid #bbf7d0", display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                  Dropdown Options List ({options.length} configured)
                </span>
                {options.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearOptions}
                    style={{ background: "transparent", border: "none", color: C.danger, fontSize: 11, fontWeight: 600, cursor: "pointer" }}
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, minHeight: 40, padding: 8, background: "#fff", borderRadius: 6, border: "1px solid #86efac", maxHeight: 150, overflowY: "auto", alignItems: "flex-start" }}>
                {options.length === 0 ? (
                  <span style={{ fontSize: 11.5, color: C.muted, fontStyle: "italic", padding: 4 }}>
                    No dropdown options added yet. Type below and click <strong>Add</strong> or use presets.
                  </span>
                ) : (
                  options.map((opt, oIdx) => (
                    <span
                      key={oIdx}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        background: "#dcfce7",
                        color: "#15803d",
                        border: "1px solid #86efac",
                        borderRadius: 20,
                        padding: "3px 10px",
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      <span>{opt}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(oIdx)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#166534",
                          cursor: "pointer",
                          fontSize: 12,
                          lineHeight: 1,
                          padding: 0,
                          fontWeight: 800,
                        }}
                        title="Remove option"
                      >
                        ✕
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="text"
                  value={optInput}
                  onChange={(e) => setOptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      handleAddOption();
                    }
                  }}
                  placeholder="Type an option name (e.g. 'POSITIVE', 'FEW', 'CLEAR')..."
                  style={inp({ flex: 1, height: 34 })}
                />
                <button
                  type="button"
                  onClick={() => handleAddOption()}
                  style={Btn("accent", { height: 34, padding: "0 14px", fontSize: 12 })}
                >
                  + Add Option
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 4 }}>
                <span style={{ fontSize: 10, fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>Quick Option Presets:</span>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {[
                    { label: "Positive / Negative", list: ["Negative", "Positive"] },
                    { label: "Reactive / Non-Reactive", list: ["NON-REACTIVE", "REACTIVE"] },
                    { label: "Color Presets", list: ["STRAW", "LIGHT YELLOW", "YELLOW", "DARK YELLOW", "AMBER", "ORANGE", "RED"] },
                    { label: "Transparency", list: ["CLEAR", "SLIGHTLY HAZY", "HAZY", "CLOUDY", "TURBID"] },
                    { label: "Grading (+ to ++++)", list: ["Negative", "Trace", "+", "++", "+++", "++++"] },
                    { label: "Abundance (None – Abundant)", list: ["NONE", "RARE", "FEW", "OCCASSIONAL", "MODERATE", "ABUNDANT"] },
                    { label: "Seen / None Seen", list: ["NONE SEEN", "SEEN"] },
                  ].map((preset, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => applyPreset(preset.list)}
                      style={{
                        padding: "3px 8px",
                        borderRadius: 4,
                        border: "1px solid #86efac",
                        background: "#fff",
                        color: "#166534",
                        fontSize: 10.5,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div style={{ padding: 14, background: C.surface, borderRadius: 8, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase" }}>
              Display Toggles & Advanced Features
            </span>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.text, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showUnit}
                  onChange={(e) => setShowUnit(e.target.checked)}
                  style={{ accentColor: C.accent }}
                />
                <span>Show Unit on Report</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.text, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showNormal}
                  onChange={(e) => setShowNormal(e.target.checked)}
                  style={{ accentColor: C.accent }}
                />
                <span>Show Reference Range on Report</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.text, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showFlag}
                  onChange={(e) => setShowFlag(e.target.checked)}
                  style={{ accentColor: C.accent }}
                />
                <span>Enable High / Low Flagging (Auto-Flag)</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.text, cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={showCount}
                  onChange={(e) => setShowCount(e.target.checked)}
                  style={{ accentColor: C.accent }}
                />
                <span>Enable Secondary Counter Input (e.g. Cast count)</span>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: C.text, cursor: "pointer", gridColumn: "1 / -1" }}>
                <input
                  type="checkbox"
                  checked={showBrand}
                  onChange={(e) => setShowBrand(e.target.checked)}
                  style={{ accentColor: C.accent }}
                />
                <span>Enable Kit Brand Selection (e.g. for Serology / Pregnancy kits)</span>
              </label>
            </div>

            {showBrand && (
              <div style={{ marginTop: 6, padding: 10, background: "#fff", borderRadius: 6, border: `1px solid ${C.border}`, display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: C.muted }}>Test Kit Brands ({brands.length})</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {brands.map((b, bIdx) => (
                    <span key={bIdx} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 12, background: C.surface, border: `1px solid ${C.border}`, fontSize: 11, fontWeight: 600 }}>
                      {b}
                      <button type="button" onClick={() => handleRemoveBrand(bIdx)} style={{ background: "transparent", border: "none", color: C.danger, cursor: "pointer", fontSize: 11, padding: 0 }}>✕</button>
                    </span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <input
                    type="text"
                    value={brandInput}
                    onChange={(e) => setBrandInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddBrand(); } }}
                    placeholder="e.g. CTK, INTEC, Partners, ADVAN..."
                    style={inp({ flex: 1, height: 30, fontSize: 11.5 })}
                  />
                  <button type="button" onClick={handleAddBrand} style={Btn("ghost", { height: 30, fontSize: 11 })}>+ Add Brand</button>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 10, flexShrink: 0 }}>
            <button type="button" onClick={onClose} style={Btn("ghost", { height: 38, padding: "0 20px" })}>
              Cancel
            </button>
            <button type="submit" style={Btn("accent", { height: 38, padding: "0 24px" })}>
              {isNew ? "✓ Create Parameter" : "💾 Update Parameter"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}