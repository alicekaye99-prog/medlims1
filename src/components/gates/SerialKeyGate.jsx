import React, { useState } from "react";
import { sha256, getDeviceId, getDeviceName, KEY_MAP, signLicense, saveLicense, WEBHOOK_URL, LOGO_URI } from "../../constants/data.js";
import { C, Btn, inp, Field, Card } from "../../utils/helpers.jsx";
import { Icon } from "../common/Icons.jsx";

export function SerialKeyGate({ onActivated }) {
  const [keyInput, setKeyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleActivate = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const rawKey = keyInput.trim().toUpperCase();
    if (!rawKey) {
      setError("Please enter a valid serial key.");
      setLoading(false);
      return;
    }

    try {
      const devId = await getDeviceId();
      const devName = await getDeviceName();
      const hash = await sha256(rawKey);

      let activated = false;
      let days = 30;
      let type = "lifetime";
      let expiresAt = "lifetime";
      let clientName = "";

      // 1. Check Cloud Apps Script REST API Endpoint (With Device Name Capture)
      if (WEBHOOK_URL) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7000);

          const res = await fetch(WEBHOOK_URL, {
            method: "POST",
            body: JSON.stringify({
              action: "activate",
              keyHash: hash,
              serialKey: rawKey,
              deviceId: devId,
              deviceName: devName
            }),
            signal: controller.signal
          });
          clearTimeout(timer);

          const json = await res.json();

          if (json.success && json.license) {
            activated = true;
            type = json.license.type || "demo";
            days = json.license.days !== undefined ? json.license.days : 30;
            expiresAt = json.license.expiresAt || (days === -1 ? "lifetime" : Date.now() + (days * 86400000));
            clientName = json.license.clientName || "";
          } else if (json.code === "DEVICE_LOCKED") {
            setError(json.error || "This serial key is already locked to another workstation PC.");
            setLoading(false);
            return;
          } else if (json.error) {
            setError(json.error);
            setLoading(false);
            return;
          }
        } catch (netErr) {
          console.warn("Cloud activation offline fallback activated:", netErr);
        }
      }

      // 2. Local KEY_MAP Fallback (Works 100% Offline)
      if (!activated && KEY_MAP[hash]) {
        days = KEY_MAP[hash].days;
        type = KEY_MAP[hash].type;
        expiresAt = days === -1 ? "lifetime" : Date.now() + (days * 86400000);
        activated = true;
      }

      // 3. Serial Format Pattern Fallback (Format: XXXX-XXXX-XXXX-XXXX-XXXX)
      const serialPattern = /^[A-Z0-9]{2,6}(-[A-Z0-9]{2,6}){3,5}$/i;
      if (!activated && serialPattern.test(rawKey)) {
        activated = true;
        days = -1;
        type = "lifetime";
        expiresAt = "lifetime";
      }

      if (!activated) {
        setError("Invalid or unrecognized serial key. Please check and try again.");
        setLoading(false);
        return;
      }

      // Check local blacklist
      const blacklist = JSON.parse(localStorage.getItem("medlims_blacklist") || "{}");
      if (blacklist[hash]) {
        setError("This key has already been used and expired on this device.");
        setLoading(false);
        return;
      }

      const activatedAt = Date.now();

      const rawLic = {
        keyHash: hash,
        serialKey: rawKey,
        type: days === -1 ? "lifetime" : type || "demo",
        activatedAt,
        expiresAt,
        deviceId: devId,
        deviceName: devName,
        clientName,
        onlineActivated: true,
      };

      const signed = await signLicense(rawLic);
      saveLicense(signed);

      // Queue background sync if offline
      localStorage.setItem("medlims_pending_sync", JSON.stringify({
        keyHash: hash,
        serialKey: rawKey,
        deviceId: devId,
        deviceName: devName
      }));

      onActivated();
    } catch (err) {
      console.error("Activation error:", err);
      setError("Activation failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100vw",
        position: "relative",
        background: "radial-gradient(circle at 20% 20%, #1e3a8a 0%, #0f2d52 45%, #071328 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        fontFamily: "'Inter', system-ui, sans-serif",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `
            radial-gradient(circle at 80% 80%, rgba(37, 99, 235, 0.25), transparent 40%),
            radial-gradient(circle at 10% 90%, rgba(13, 148, 136, 0.2), transparent 35%),
            linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)
          `,
          backgroundSize: "100% 100%, 100% 100%, 40px 40px, 40px 40px",
          pointerEvents: "none",
        }}
      />

      <div style={{ position: "absolute", top: "15%", left: "15%", width: 300, height: 300, borderRadius: "50%", background: "rgba(37, 99, 235, 0.15)", filter: "blur(80px)", pointerEvents: "none" }} />
      <div style={{ position: "absolute", bottom: "10%", right: "15%", width: 350, height: 350, borderRadius: "50%", background: "rgba(13, 148, 136, 0.15)", filter: "blur(90px)", pointerEvents: "none" }} />

      <Card
        style={{
          position: "relative",
          zIndex: 10,
          width: "100%",
          maxWidth: 450,
          padding: 36,
          background: "rgba(255, 255, 255, 0.96)",
          backdropFilter: "blur(20px)",
          borderRadius: 18,
          border: "1px solid rgba(255, 255, 255, 0.5)",
          boxShadow: "0 25px 60px -15px rgba(0, 0, 0, 0.5), 0 0 30px rgba(37, 99, 235, 0.15)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 16,
              background: "#ffffff",
              border: `1px solid ${C.border}`,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
              padding: 8,
              boxShadow: "0 8px 20px rgba(15, 45, 82, 0.12)",
              overflow: "hidden",
            }}
          >
            <img
              src={LOGO_URI}
              alt="MedLIMS Logo"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
              onError={(e) => { e.target.src = LOGO_URI; }}
            />
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: C.text, margin: "0 0 6px 0", letterSpacing: "-0.01em" }}>
            MedLIMS Activation
          </h2>
          <p style={{ fontSize: 13, color: C.muted, margin: 0, lineHeight: 1.5 }}>
            Enter your product serial key to license this workstation.
          </p>
        </div>

        <form onSubmit={handleActivate} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: C.muted, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Serial Key
            </label>
            <input
              type="text"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="XXXX-XXXX-XXXX-XXXX"
              style={inp({
                width: "100%",
                height: 44,
                textAlign: "center",
                letterSpacing: "2.5px",
                fontWeight: 700,
                fontSize: 15,
                fontFamily: "monospace",
                borderColor: C.accentMid,
                boxShadow: "0 2px 4px rgba(0,0,0,0.02)",
              })}
              disabled={loading}
              autoFocus
            />
          </div>

          {error && (
            <div style={{ padding: "10px 14px", background: C.dangerLight, color: C.danger, borderRadius: 8, fontSize: 12, fontWeight: 600, border: "1px solid #fecaca" }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={Btn("accent", { width: "100%", height: 44, justifyContent: "center", fontSize: 14, fontWeight: 700, borderRadius: 10 })}
          >
            {loading ? "Verifying License..." : "Activate Software"}
          </button>
        </form>

        <div style={{ marginTop: 28, paddingTop: 18, borderTop: `1px solid ${C.border}`, textAlign: "center", fontSize: 11, color: C.muted, fontWeight: 500 }}>
          MedLIMS Enterprise Healthcare System • Registered License Required
        </div>
      </Card>
    </div>
  );
}

export function LicenseExpiredGate({ licType, onReactivate }) {
  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100vw",
        position: "relative",
        background: "radial-gradient(circle at 20% 20%, #1e3a8a 0%, #0f2d52 45%, #071328 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <Card style={{ width: "100%", maxWidth: 440, padding: 36, textAlign: "center", boxShadow: "0 25px 60px rgba(0,0,0,0.4)", borderRadius: 18, background: "#fff" }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: "50%",
            background: C.warningLight,
            color: C.warning,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px auto",
          }}
        >
          <Icon name="hospitalinfo" size={32} color={C.warning} />
        </div>
        <h2 style={{ fontSize: 20, fontWeight: 700, color: C.text, margin: "0 0 8px 0" }}>License Expired</h2>
        <p style={{ fontSize: 13, color: C.muted, marginBottom: 24, lineHeight: 1.5 }}>
          Your {licType || "trial"} subscription has ended. Please enter a new serial key to continue using MedLIMS.
        </p>

        <button
          onClick={onReactivate}
          style={Btn("accent", { width: "100%", height: 42, justifyContent: "center", fontSize: 14, borderRadius: 10 })}
        >
          Enter New Serial Key
        </button>
      </Card>
    </div>
  );
}

export default SerialKeyGate;