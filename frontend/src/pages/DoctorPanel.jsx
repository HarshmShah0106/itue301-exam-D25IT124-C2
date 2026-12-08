import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RefreshCw,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiGet, apiPatch } from "../services/api";

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [feedback, setFeedback] = useState(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate("/", { replace: true });
  }, [logout, navigate]);

  const loadDoctors = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
      try {
        const result = await apiGet("/doctors", { token, signal });
        setDoctors(Array.isArray(result?.data) ? result.data : []);
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (err?.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err?.message || "Unable to load doctor availability.");
      } finally {
        setLoading(false);
      }
    },
    [token, handleUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadDoctors(controller.signal);
    return () => controller.abort();
  }, [loadDoctors]);

  async function handleToggleAvailability(doctor) {
    if (updatingId) return;
    setUpdatingId(doctor._id);
    setFeedback(null);

    try {
      const result = await apiPatch(
        `/doctors/${doctor._id}`,
        { isAvailable: !doctor.isAvailable },
        { token }
      );
      const updated = result?.data;
      if (updated) {
        setDoctors((prev) =>
          prev.map((d) => (d._id === updated._id ? { ...d, ...updated } : d))
        );
      }
      setFeedback({
        type: "success",
        message: `${doctor.name} is now marked as ${
          !doctor.isAvailable ? "Available" : "Unavailable"
        }.`,
      });
    } catch (err) {
      if (err?.status === 401) {
        handleUnauthorized();
        return;
      }
      setFeedback({
        type: "error",
        message: err?.message || "Failed to update doctor availability.",
      });
    } finally {
      setUpdatingId("");
    }
  }

  const availableCount = doctors.filter((d) => d.isAvailable).length;
  const unavailableCount = doctors.length - availableCount;

  return (
    <main className="page-container container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Dashboard</h1>
          <p className="page-subtitle">
            Welcome, {user?.name}. Manage clinic availability and review your
            upcoming consultation workflow.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={
            feedback.type === "error"
              ? "form-error-banner"
              : "form-success-banner"
          }
          role="status"
        >
          {feedback.type === "error" ? (
            <AlertCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Overview cards */}
      <section className="stats-grid" aria-label="Doctor overview">
        <div className="stat-card">
          <div className="stat-icon stat-icon-navy">
            <Users size={20} />
          </div>
          <div>
            <div className="stat-value">{doctors.length}</div>
            <div className="stat-label">Total Specialists</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-teal">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="stat-value">{availableCount}</div>
            <div className="stat-label">Available Doctors</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-grey">
            <Activity size={20} />
          </div>
          <div>
            <div className="stat-value">{unavailableCount}</div>
            <div className="stat-label">Unavailable Doctors</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <ClipboardCheck size={20} />
          </div>
          <div>
            <div className="stat-value">09:00–12:30</div>
            <div className="stat-label">Clinic Shift</div>
          </div>
        </div>
      </section>

      <div className="doctor-panel-grid">
        {/* Live Doctor Availability Management (PATCH /api/v1/doctors/:id) */}
        <section className="section-card placeholder-card">
          <div className="section-header-row">
            <div className="placeholder-header">
              <span className="placeholder-icon">
                <CalendarClock size={20} />
              </span>
              <div>
                <h2 className="section-heading">Doctor Availability</h2>
                <span className="placeholder-tag">
                  Live API + Cache Invalidation
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn-outline-sm"
              onClick={() => loadDoctors()}
              disabled={loading}
            >
              <RefreshCw size={14} className={loading ? "spin" : ""} />
              <span>Refresh</span>
            </button>
          </div>

          {loading && (
            <div className="placeholder-preview-list">
              <div className="placeholder-preview-item">Loading doctors…</div>
            </div>
          )}

          {!loading && error && (
            <div className="inline-error-box" role="alert">
              <span className="inline-error-msg">
                <AlertCircle size={16} />
                <span>{error}</span>
              </span>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => loadDoctors()}
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && (
            <div className="placeholder-preview-list">
              {doctors.map((doctor) => {
                const isUpdating = updatingId === doctor._id;
                return (
                  <div key={doctor._id} className="placeholder-preview-item">
                    <div>
                      <div className="doctor-panel-name">{doctor.name}</div>
                      <div className="doctor-panel-spec">
                        {doctor.specialization} · ₹{doctor.consultationFee}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={
                        doctor.isAvailable
                          ? "btn-outline-sm"
                          : "btn-secondary btn-sm"
                      }
                      onClick={() => handleToggleAvailability(doctor)}
                      disabled={Boolean(updatingId)}
                    >
                      {isUpdating ? (
                        <Loader2 size={14} className="spin" />
                      ) : doctor.isAvailable ? (
                        "Available"
                      ) : (
                        "Unavailable"
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Appointment Status Update Placeholder */}
        <section className="section-card placeholder-card">
          <div className="placeholder-header">
            <span className="placeholder-icon">
              <ClipboardCheck size={20} />
            </span>
            <div>
              <h2 className="section-heading">Appointment Status Updates</h2>
              <span className="placeholder-tag">API Ready (PATCH /status)</span>
            </div>
          </div>
          <p className="placeholder-desc">
            Doctors can advance appointments sequentially through the strict
            clinic workflow via <code>PATCH /api/v1/appointments/:id/status</code>.
          </p>
          <div className="placeholder-preview-list">
            <div className="placeholder-preview-item">
              <span>Step 1: Patient arrives at clinic</span>
              <span className="status-badge status-badge-teal">Checked-in</span>
            </div>
            <div className="placeholder-preview-item">
              <span>Step 2: Consultation begins</span>
              <span className="status-badge status-badge-orange">
                In Consultation
              </span>
            </div>
            <div className="placeholder-preview-item">
              <span>Step 3: Visit finished</span>
              <span className="status-badge status-badge-green">Completed</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
