import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  HeartPulse,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  Video,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { user, role, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  // Redirect already-authenticated users to their respective dashboard
  if (user) {
    return (
      <Navigate
        to={role === "doctor" ? "/doctor" : "/my-appointments"}
        replace
      />
    );
  }

  function validateInputs() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return "Please enter your email address.";
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(trimmedEmail)) {
      return "Please enter a valid email address (e.g., patient@medislot.in).";
    }
    if (!password) {
      return "Please enter your password.";
    }
    if (password.length < 6) {
      return "Password must be at least 6 characters long.";
    }
    return "";
  }

  function handleSubmit(event) {
    event.preventDefault();
    const validationError = validateInputs();
    if (validationError) {
      setError(validationError);
      return;
    }

    const result = login(email, password);
    if (!result.success) {
      setError(result.error);
      return;
    }

    setError("");
    if (result.user.role === "doctor") {
      navigate("/doctor", { replace: true });
    } else {
      navigate("/my-appointments", { replace: true });
    }
  }

  function fillDemoCredentials(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError("");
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

      {/* Right login form section */}
      <section className="login-form-panel">
        <div className="login-card">
          <div className="login-card-header">
            <h2>Sign in to MediSlot</h2>
            <p>Access your appointments or clinic dashboard</p>
          </div>

          {error && (
            <div className="form-error-banner" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="login-form">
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
                  placeholder="you@medislot.in"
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

            <button type="submit" className="btn-primary btn-full">
              Sign In
            </button>
          </form>

          {/* Demo credentials box */}
          <div className="demo-credentials-box">
            <div className="demo-box-header">
              <ShieldCheck size={16} />
              <span>Task 1 Demo Accounts (Mock Auth)</span>
            </div>
            <p className="demo-box-note">
              Temporary local mock authentication is active for Task 1. Real JWT
              &amp; backend verification will be integrated in later tasks.
            </p>

            <div className="demo-account-list">
              <div className="demo-account-item">
                <div>
                  <div className="demo-role-title">Patient Account</div>
                  <div className="demo-creds-text">
                    patient@medislot.in / patient123
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-demo-fill"
                  onClick={() =>
                    fillDemoCredentials("patient@medislot.in", "patient123")
                  }
                >
                  Use
                </button>
              </div>

              <div className="demo-account-item">
                <div>
                  <div className="demo-role-title">Doctor Account</div>
                  <div className="demo-creds-text">
                    doctor@medislot.in / doctor123
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-demo-fill"
                  onClick={() =>
                    fillDemoCredentials("doctor@medislot.in", "doctor123")
                  }
                >
                  Use
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
