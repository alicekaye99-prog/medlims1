import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";

class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Global Error Boundary caught an error:", error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            background: "#0d213a",
            color: "#ffffff",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            fontFamily: "'Inter', system-ui, sans-serif",
            textAlign: "center",
          }}
        >
          <div
            style={{
              background: "#ffffff",
              color: "#0f172a",
              borderRadius: 16,
              padding: 32,
              maxWidth: 480,
              width: "100%",
              boxShadow: "0 25px 50px rgba(0,0,0,0.4)",
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: "50%",
                background: "#fef2f2",
                color: "#dc2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px auto",
                fontSize: 24,
                fontWeight: 800,
              }}
            >
              ⚠️
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 700, margin: "0 0 8px 0" }}>
              MedLIMS Application Recovered
            </h2>
            <p style={{ fontSize: 13, color: "#64748b", lineHeight: 1.5, marginBottom: 24 }}>
              An unexpected runtime error was caught and safely isolated. Your saved database and license key remain fully intact.
            </p>
            <button
              onClick={this.handleReload}
              style={{
                height: 40,
                padding: "0 24px",
                borderRadius: 8,
                background: "#2563eb",
                color: "#ffffff",
                border: "none",
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              ↺ Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Global unhandled promise rejection and async error listeners to prevent process crashes
window.addEventListener("error", (e) => {
  console.warn("Global async error intercepted:", e.error || e.message);
});

window.addEventListener("unhandledrejection", (e) => {
  console.warn("Global unhandled promise rejection intercepted:", e.reason);
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <App />
    </GlobalErrorBoundary>
  </React.StrictMode>
);