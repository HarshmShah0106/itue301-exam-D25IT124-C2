import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  Globe,
  KeyRound,
  Laptop,
  Moon,
  Shield,
  Sun,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useThemeLanguage } from "../context/ThemeLanguageContext";
import { apiDelete, apiGet, apiPost } from "../services/api";

export default function SettingsPage() {
  const { user, token, logout } = useAuth();
  const { theme, setTheme, language, setLanguage } = useThemeLanguage();
  const navigate = useNavigate();

  const [mfaPassword, setMfaPassword] = useState("");
  const [mfaSetupData, setMfaSetupData] = useState(null);
  const [totpCode, setTotpCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [mfaEnabled, setMfaEnabled] = useState(Boolean(user?.mfaEnabled));

  const [sessions, setSessions] = useState([]);
  const [activity, setActivity] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate("/", { replace: true });
  }, [logout, navigate]);

  const loadSecurityData = useCallback(async () => {
    if (!token) return;
    try {
      const [sRes, aRes] = await Promise.all([
        apiGet("/security/sessions", { token }),
        apiGet("/security/login-activity", { token }),
      ]);
      setSessions(sRes?.data || []);
      setActivity(aRes?.data || []);
    } catch (err) {
      if (err?.status === 401) handleUnauthorized();
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    loadSecurityData();
  }, [loadSecurityData]);

  async function handleStartMfaSetup(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiPost("/security/mfa/setup", { password: mfaPassword }, { token });
      setMfaSetupData(res?.data || null);
      setMfaPassword("");
    } catch (err) {
      setFeedback({ type: "error", message: err?.message || "Could not start MFA setup." });
    }
  }

  async function handleEnableMfa(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await apiPost("/security/mfa/enable", { code: totpCode }, { token });
      setMfaEnabled(true);
      setRecoveryCodes(res?.data?.recoveryCodes || []);
      setMfaSetupData(null);
      setTotpCode("");
      setFeedback({ type: "success", message: "MFA enabled! Save your recovery codes securely." });
      loadSecurityData();
    } catch (err) {
      setFeedback({ type: "error", message: err?.message || "Invalid verification code." });
    }
  }

  async function handleDisableMfa(e) {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiPost("/security/mfa/disable", { password: mfaPassword }, { token });
      setMfaEnabled(false);
      setMfaPassword("");
      setRecoveryCodes([]);
      setFeedback({ type: "success", message: "MFA disabled." });
      loadSecurityData();
    } catch (err) {
      setFeedback({ type: "error", message: err?.message || "Could not disable MFA." });
    }
  }

  async function handleRevokeSession(jti) {
    try {
      await apiDelete(`/security/sessions/${jti}`, { token });
      loadSecurityData();
    } catch (err) {
      setFeedback({ type: "error", message: err?.message || "Failed to revoke session." });
    }
  }

  async function handleRevokeAll(scope) {
    try {
      await apiDelete(`/security/sessions?scope=${scope}`, { token });
      if (scope === "all") {
        handleUnauthorized();
        return;
      }
      setFeedback({ type: "success", message: "Signed out of other sessions." });
      loadSecurityData();
    } catch (err) {
      setFeedback({ type: "error", message: err?.message || "Failed to revoke sessions." });
    }
  }

  return (
    <main className="page-container container">
      <div className="page-header">
        <h1 className="page-title">Settings &amp; Account Security</h1>
        <p className="page-subtitle">
          Manage appearance, language preferences, two-factor authentication (TOTP), and active sessions.
        </p>
      </div>

      {feedback && (
        <div
          className={feedback.type === "error" ? "form-error-banner" : "form-success-banner"}
          role="status"
        >
          {feedback.type === "error" ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="doctor-panel-grid">
        {/* Profile, Theme & Language */}
        <section className="section-card">
          <h2 className="section-heading">Profile &amp; Preferences</h2>
          <div className="modal-details-box" style={{ marginBottom: 16 }}>
            <div className="modal-detail-row"><span>Name</span><strong>{user?.name}</strong></div>
            <div className="modal-detail-row"><span>Email</span><strong>{user?.email}</strong></div>
            <div className="modal-detail-row"><span>Role</span><strong style={{ textTransform: "capitalize" }}>{user?.role}</strong></div>
          </div>

          <div className="form-group">
            <span className="form-label">Appearance</span>
            <div className="view-toggle">
              <button type="button" className={`view-toggle-btn ${theme === "light" ? "view-toggle-active" : ""}`} onClick={() => setTheme("light")}>
                <Sun size={14} /> Light
              </button>
              <button type="button" className={`view-toggle-btn ${theme === "dark" ? "view-toggle-active" : ""}`} onClick={() => setTheme("dark")}>
                <Moon size={14} /> Dark
              </button>
              <button type="button" className={`view-toggle-btn ${theme === "system" ? "view-toggle-active" : ""}`} onClick={() => setTheme("system")}>
                <Laptop size={14} /> System
              </button>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: 14 }}>
            <label htmlFor="lang-select" className="form-label detail-with-icon">
              <Globe size={15} /> Language
            </label>
            <select
              id="lang-select"
              className="filter-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="gu">ગુજરાતી (Gujarati)</option>
            </select>
          </div>
        </section>

        {/* TOTP Multi-Factor Authentication */}
        <section className="section-card">
          <div className="section-header-row">
            <h2 className="section-heading detail-with-icon">
              <Shield size={18} /> Two-Factor Authentication (TOTP)
            </h2>
            <span className={`status-badge ${mfaEnabled ? "status-badge-green" : "status-badge-grey"}`}>
              {mfaEnabled ? "Enabled" : "Disabled"}
            </span>
          </div>

          {!mfaEnabled && !mfaSetupData && (
            <form onSubmit={handleStartMfaSetup} className="login-form">
              <p className="placeholder-desc">
                Re-enter your password to generate a TOTP QR code for your authenticator app.
              </p>
              <input
                type="password"
                className="discovery-input"
                placeholder="Current password"
                value={mfaPassword}
                onChange={(e) => setMfaPassword(e.target.value)}
              />
              <button type="submit" className="btn-primary btn-sm" disabled={!mfaPassword}>
                <KeyRound size={15} /> Set Up MFA
              </button>
            </form>
          )}

          {mfaSetupData && (
            <form onSubmit={handleEnableMfa} className="login-form">
              <img src={mfaSetupData.qrDataUrl} alt="MFA QR Code" style={{ width: 150, borderRadius: 8 }} />
              <p className="placeholder-desc">
                Manual key: <code>{mfaSetupData.manualSecret}</code>
              </p>
              <input
                type="text"
                className="discovery-input"
                placeholder="Enter 6-digit authenticator code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
              />
              <button type="submit" className="btn-primary btn-sm" disabled={!totpCode}>
                Verify &amp; Enable MFA
              </button>
            </form>
          )}

          {recoveryCodes.length > 0 && (
            <div className="instructions-box" style={{ marginTop: 12 }}>
              <div>
                <strong>One-Time Recovery Codes (store safely):</strong>
                <div style={{ marginTop: 6, fontFamily: "monospace" }}>
                  {recoveryCodes.join(" · ")}
                </div>
              </div>
            </div>
          )}

          {mfaEnabled && (
            <form onSubmit={handleDisableMfa} className="login-form" style={{ marginTop: 12 }}>
              <input
                type="password"
                className="discovery-input"
                placeholder="Confirm password to disable MFA"
                value={mfaPassword}
                onChange={(e) => setMfaPassword(e.target.value)}
              />
              <button type="submit" className="btn-cancel-appointment" disabled={!mfaPassword}>
                Disable MFA
              </button>
            </form>
          )}
        </section>

        {/* Active Sessions */}
        <section className="section-card">
          <div className="section-header-row">
            <h2 className="section-heading">Active Sessions ({sessions.length})</h2>
            <div className="header-actions-group">
              <button type="button" className="btn-outline-sm" onClick={() => handleRevokeAll("others")}>
                Sign out others
              </button>
              <button type="button" className="btn-cancel-appointment" onClick={() => handleRevokeAll("all")}>
                Sign out all
              </button>
            </div>
          </div>
          <div className="history-list">
            {sessions.map((s) => (
              <div key={s.jti} className="history-item">
                <div>
                  <strong>{s.isCurrent ? "Current Session" : "Session"}</strong> ·{" "}
                  <span className="history-time">{s.userAgent?.slice(0, 48)}</span>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    className="btn-outline-sm"
                    onClick={() => handleRevokeSession(s.jti)}
                  >
                    <Trash2 size={13} /> Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Recent Login Activity */}
        <section className="section-card">
          <h2 className="section-heading">Recent Login Activity</h2>
          <div className="history-list">
            {activity.map((ev) => (
              <div key={ev._id} className="history-item">
                <span>
                  <strong>{ev.eventType}</strong> — {ev.message}
                </span>
                <span className="history-time">
                  {new Date(ev.createdAt).toLocaleString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
