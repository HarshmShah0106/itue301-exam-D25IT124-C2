import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  Phone,
  Stethoscope,
  User,
  Video,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiPost } from "../services/api";

export default function LoginPage() {
  const { user, role, login, verifyMfa } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("login"); // "login" | "register" | "mfa"
  const [mfaChallengeToken, setMfaChallengeToken] = useState("");
  const [mfaCode, setMfaCode] = useState("");

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registration form state
  const [fullName, setFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Feedback & loading state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Redirect already-authenticated users to their respective dashboard
  if (user) {
    const dest =
      role === "admin"
        ? "/admin"
        : role === "doctor"
        ? "/doctor"
        : "/my-appointments";
    return <Navigate to={dest} replace />;
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setSuccessMessage("");
  }

  function validateLoginInputs() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return "Please enter your email address.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return "Please enter a valid email address.";
    }
    if (!password) {
      return "Please enter your password.";
    }
    if (password.length < 6) {
      return "Password must be at least 6 characters long.";
    }
    return "";
  }

  function validateRegisterInputs() {
    if (!fullName.trim()) {
      return "Please enter your full name.";
    }
    const trimmedEmail = regEmail.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return "Please enter a valid email address.";
    }
    if (!/^[0-9]{10}$/.test(phone.trim())) {
      return "Please enter a valid 10-digit phone number.";
    }
    if (regPassword.length < 6) {
      return "Password must be at least 6 characters long.";
    }
    if (regPassword !== confirmPassword) {
      return "Passwords do not match.";
    }
    return "";
  }

  async function handleLoginSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const validationError = validateLoginInputs();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccessMessage("");

    const result = await login(email, password);
    setSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    if (result.mfaRequired) {
      setMfaChallengeToken(result.mfaChallengeToken);
      setMode("mfa");
      return;
    }

    const dest =
      result.user.role === "admin"
        ? "/admin"
        : result.user.role === "doctor"
        ? "/doctor"
        : "/my-appointments";
    navigate(dest, { replace: true });
  }

  async function handleMfaSubmit(event) {
    event.preventDefault();
    if (!mfaCode.trim() || submitting) return;
    setSubmitting(true);
    setError("");
    const result = await verifyMfa(mfaChallengeToken, mfaCode);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error);
      return;
    }
    const dest =
      result.user.role === "admin"
        ? "/admin"
        : result.user.role === "doctor"
        ? "/doctor"
        : "/my-appointments";
    navigate(dest, { replace: true });
  }

  async function handleRegisterSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const validationError = validateRegisterInputs();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccessMessage("");

    try {
      await apiPost("/auth/register", {
        name: fullName.trim(),
        email: regEmail.trim(),
        phone: phone.trim(),
        password: regPassword,
      });

      const registeredEmail = regEmail.trim();
      setFullName("");
      setRegEmail("");
      setPhone("");
      setRegPassword("");
      setConfirmPassword("");

      // Switch to Sign In mode and prefill email
      setEmail(registeredEmail);
      setPassword("");
      setMode("login");
      setSuccessMessage(
        "Account created successfully! Please sign in with your credentials."
      );
    } catch (err) {
      setError(
        err?.message || "Unable to create your account. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      {/* Left branding & illustration section */}
      <section className="login-brand-panel">
        <div className="login-brand-content">
          <div className="login-logo">
            <span className="login-logo-icon">
              <Stethoscope size={24} />
            </span>
            <span className="login-logo-text">
              Medi<span className="brand-accent">Slot</span>
            </span>
          </div>

          <div className="login-hero">
            <span className="login-hero-tag">
              <HeartPulse size={15} />
              <span>Modern Clinic Scheduling</span>
            </span>
            <h1 className="login-hero-title">
              Healthcare appointments, simplified for patients and doctors.
            </h1>
            <p className="login-hero-subtitle">
              Book verified specialist slots, choose between in-person clinic
              visits or video consultations, and track your visit status in real
              time.
            </p>
          </div>

          {/* Healthcare-themed visual card */}
          <div className="login-illustration-card" aria-hidden="true">
            <div className="illus-row">
              <div className="illus-badge illus-badge-teal">
                <CalendarCheck size={18} />
              </div>
              <div>
                <div className="illus-title">Dr. Aarav Mehta — Cardiology</div>
                <div className="illus-sub">10/12/2026 · 09:30 AM · Clinic</div>
              </div>
              <span className="status-badge status-badge-blue">Booked</span>
            </div>
            <div className="illus-divider" />
            <div className="illus-row">
              <div className="illus-badge illus-badge-navy">
                <Video size={18} />
              </div>
              <div>
                <div className="illus-title">Video Consultation</div>
                <div className="illus-sub">20% instant telehealth savings</div>
              </div>
              <span className="video-badge">VIDEO</span>
            </div>
          </div>

          <ul className="login-benefits">
            <li>
              <CheckCircle2 size={18} className="benefit-icon" />
              <span>Instant slot booking with transparent consultation fees</span>
            </li>
            <li>
              <CheckCircle2 size={18} className="benefit-icon" />
              <span>Flexible in-person clinic &amp; 20% off video visits</span>
            </li>
            <li>
              <CheckCircle2 size={18} className="benefit-icon" />
              <span>Role-based portal for patients and clinic doctors</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Right login / registration form section */}
      <section className="login-form-panel">
        <div className="login-card">
          <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`auth-tab ${mode === "login" ? "auth-tab-active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={`auth-tab ${
                mode === "register" ? "auth-tab-active" : ""
              }`}
              onClick={() => switchMode("register")}
            >
              Create Account
            </button>
          </div>

          <div className="login-card-header">
            <h2>
              {mode === "login"
                ? "Sign in to MediSlot"
                : "Create Patient Account"}
            </h2>
            <p>
              {mode === "login"
                ? "Access your appointments or clinic dashboard"
                : "Register to book clinic and video consultations"}
            </p>
          </div>

          {successMessage && (
            <div className="form-success-banner" role="status">
              <CheckCircle2 size={17} />
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div className="form-error-banner" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}

          {mode === "mfa" ? (
            <form onSubmit={handleMfaSubmit} noValidate className="login-form">
              <div className="form-group">
                <label htmlFor="mfa-code" className="form-label">
                  Authenticator or Recovery Code
                </label>
                <div className="input-with-icon">
                  <Lock size={17} className="input-icon" />
                  <input
                    id="mfa-code"
                    type="text"
                    className="form-input"
                    placeholder="Enter 6-digit TOTP or recovery code"
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                  />
                </div>
              </div>
              <button type="submit" className="btn-primary btn-full" disabled={submitting}>
                {submitting ? "Verifying…" : "Verify & Sign In"}
              </button>
              <button
                type="button"
                className="btn-secondary btn-full"
                onClick={() => switchMode("login")}
              >
                Back to Sign In
              </button>
            </form>
          ) : mode === "login" ? (
            <form onSubmit={handleLoginSubmit} noValidate className="login-form">
              <div className="form-group">
                <label htmlFor="login-email" className="form-label">
                  Email Address
                </label>
                <div className="input-with-icon">
                  <Mail size={17} className="input-icon" />
                  <input
                    id="login-email"
                    type="email"
                    className="form-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="login-password" className="form-label">
                  Password
                </label>
                <div className="input-with-icon">
                  <Lock size={17} className="input-icon" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    className="form-input input-with-toggle"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary btn-full"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 size={17} className="spin" />
                    <span>Signing In…</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegisterSubmit}
              noValidate
              className="login-form"
            >
              <div className="form-group">
                <label htmlFor="reg-name" className="form-label">
                  Full Name
                </label>
                <div className="input-with-icon">
                  <User size={17} className="input-icon" />
                  <input
                    id="reg-name"
                    type="text"
                    className="form-input"
                    placeholder="Aanya Sharma"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="name"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-email" className="form-label">
                  Email Address
                </label>
                <div className="input-with-icon">
                  <Mail size={17} className="input-icon" />
                  <input
                    id="reg-email"
                    type="email"
                    className="form-input"
                    placeholder="patient@example.com"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-phone" className="form-label">
                  Phone Number
                </label>
                <div className="input-with-icon">
                  <Phone size={17} className="input-icon" />
                  <input
                    id="reg-phone"
                    type="tel"
                    className="form-input"
                    placeholder="9876543210"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="tel"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-password" className="form-label">
                  Password
                </label>
                <div className="input-with-icon">
                  <Lock size={17} className="input-icon" />
                  <input
                    id="reg-password"
                    type={showRegPassword ? "text" : "password"}
                    className="form-input input-with-toggle"
                    placeholder="Minimum 6 characters"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    aria-label={
                      showRegPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showRegPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="reg-confirm-password" className="form-label">
                  Confirm Password
                </label>
                <div className="input-with-icon">
                  <Lock size={17} className="input-icon" />
                  <input
                    id="reg-confirm-password"
                    type={showRegPassword ? "text" : "password"}
                    className="form-input"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError("");
                    }}
                    autoComplete="new-password"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary btn-full"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 size={17} className="spin" />
                    <span>Creating Account…</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
