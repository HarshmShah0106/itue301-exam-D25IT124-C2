import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  LayoutList,
  Loader2,
  Play,
  QrCode,
  RefreshCw,
  Stethoscope,
  UserCheck,
  XCircle,
} from "lucide-react";
import AppointmentAnalytics from "../components/AppointmentAnalytics";
import AppointmentDetailsModal from "../components/AppointmentDetailsModal";
import QrCheckInModal from "../components/QrCheckInModal";
import { useAuth } from "../context/AuthContext";
import { apiGet, apiPatch } from "../services/api";

const AppointmentCalendar = lazy(() =>
  import("../components/AppointmentCalendar")
);

const WORKFLOW_COLUMNS = [
  {
    key: "booked",
    label: "Booked",
    badgeClass: "status-badge-blue",
    nextStatus: "checked-in",
    actionLabel: "Check In",
    ActionIcon: UserCheck,
  },
  {
    key: "checked-in",
    label: "Checked In",
    badgeClass: "status-badge-teal",
    nextStatus: "in-consultation",
    actionLabel: "Start Consultation",
    ActionIcon: Play,
  },
  {
    key: "in-consultation",
    label: "In Consultation",
    badgeClass: "status-badge-orange",
    nextStatus: "completed",
    actionLabel: "Complete Consultation",
    ActionIcon: CheckCircle2,
  },
  {
    key: "completed",
    label: "Completed",
    badgeClass: "status-badge-green",
    nextStatus: null,
    actionLabel: "View Details",
    ActionIcon: Eye,
  },
  {
    key: "cancelled",
    label: "Cancelled",
    badgeClass: "status-badge-grey",
    nextStatus: null,
    actionLabel: "View Details",
    ActionIcon: Eye,
  },
];

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateDDMMYYYY(dateValue) {
  if (!dateValue) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(String(dateValue));
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(dateValue);
}

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingDoctorId, setUpdatingDoctorId] = useState("");
  const [updatingApptId, setUpdatingApptId] = useState("");
  const [mobileTab, setMobileTab] = useState("booked");
  const [viewMode, setViewMode] = useState("list"); // "list" | "calendar"
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate("/", { replace: true });
  }, [logout, navigate]);

  const loadDashboard = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
      try {
        const [apptRes, docRes] = await Promise.all([
          apiGet("/appointments/doctor", { token, signal }),
          apiGet("/doctors", { token, signal }),
        ]);
        setAppointments(Array.isArray(apptRes?.data) ? apptRes.data : []);
        setDoctors(Array.isArray(docRes?.data) ? docRes.data : []);
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (err?.status === 401) {
          handleUnauthorized();
          return;
        }
        setError(err?.message || "Unable to load doctor dashboard.");
      } finally {
        setLoading(false);
      }
    },
    [token, handleUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  async function handleAdvanceStatus(appointment, nextStatus) {
    if (!nextStatus || updatingApptId) return;
    setUpdatingApptId(appointment._id);
    setFeedback(null);

    try {
      const result = await apiPatch(
        `/appointments/${appointment._id}/status`,
        { status: nextStatus },
        { token }
      );
      const updated = result?.data;
      if (updated) {
        setAppointments((prev) =>
          prev.map((a) => (a._id === updated._id ? { ...a, ...updated } : a))
        );
      }
      setFeedback({
        type: "success",
        message: `Appointment #${appointment.appointmentNo} updated to ${nextStatus}.`,
      });
    } catch (err) {
      if (err?.status === 401) {
        handleUnauthorized();
        return;
      }
      setFeedback({
        type: "error",
        message: err?.message || "Could not update appointment status.",
      });
    } finally {
      setUpdatingApptId("");
    }
  }

  async function handleToggleAvailability(doctor) {
    if (updatingDoctorId) return;
    setUpdatingDoctorId(doctor._id);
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
      setUpdatingDoctorId("");
    }
  }

  const todayISO = getTodayISO();
  const todaysCount = appointments.filter((a) =>
    String(a.date).startsWith(todayISO)
  ).length;
  const upcomingCount = appointments.filter(
    (a) => a.status === "booked"
  ).length;
  const checkedInCount = appointments.filter(
    (a) => a.status === "checked-in"
  ).length;
  const inConsultCount = appointments.filter(
    (a) => a.status === "in-consultation"
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;
  const cancelledCount = appointments.filter(
    (a) => a.status === "cancelled"
  ).length;

  function renderWorkflowCard(appointment, col) {
    const isUpdating = updatingApptId === appointment._id;
    const ActionIcon = col.ActionIcon;

    return (
      <div key={appointment._id} className="kanban-card">
        <div className="kanban-card-top">
          <span className="appointment-no">#{appointment.appointmentNo}</span>
          <span className={`status-badge ${col.badgeClass}`}>{col.label}</span>
        </div>

        <div className="kanban-patient-name">
          {appointment.patientId?.name || "Patient"}
        </div>

        <div className="kanban-meta">
          <span>
            <Calendar size={13} /> {formatDateDDMMYYYY(appointment.date)}
          </span>
          <span>
            <Clock size={13} /> {appointment.timeSlot}
          </span>
          <span>
            <Stethoscope size={13} /> {appointment.visitType}
          </span>
        </div>

        <div className="kanban-actions">
          {col.nextStatus ? (
            <>
              <button
                type="button"
                className="btn-primary btn-sm btn-full"
                disabled={Boolean(updatingApptId)}
                onClick={() =>
                  handleAdvanceStatus(appointment, col.nextStatus)
                }
              >
                {isUpdating ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <ActionIcon size={14} />
                )}
                <span>{isUpdating ? "Updating…" : col.actionLabel}</span>
              </button>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => setSelectedAppointment(appointment)}
                aria-label="View details"
              >
                <Eye size={14} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-outline-sm btn-full"
              onClick={() => setSelectedAppointment(appointment)}
            >
              <Eye size={14} />
              <span>View Details</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <main className="page-container container">
      <div className="page-header page-header-flex">
        <div>
          <h1 className="page-title">Doctor Dashboard</h1>
          <p className="page-subtitle">
            Welcome, {user?.name}. Manage patient consultations, advance visit
            stages, and update availability.
          </p>
        </div>

        <div className="header-actions-group">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setQrModalOpen(true)}
          >
            <QrCode size={16} />
            <span>Scan Appointment QR</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => loadDashboard()}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "spin" : ""} />
            <span>Refresh Queue</span>
          </button>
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

      {/* Overview Metric Cards */}
      <section className="stats-grid-6" aria-label="Doctor overview">
        <div className="stat-card">
          <div className="stat-icon stat-icon-navy">
            <Calendar size={20} />
          </div>
          <div>
            <div className="stat-value">{todaysCount}</div>
            <div className="stat-label">Today</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <CalendarCheck size={20} />
          </div>
          <div>
            <div className="stat-value">{upcomingCount}</div>
            <div className="stat-label">Upcoming</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-teal">
            <ClipboardCheck size={20} />
          </div>
          <div>
            <div className="stat-value">{checkedInCount}</div>
            <div className="stat-label">Checked In</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-orange">
            <Activity size={20} />
          </div>
          <div>
            <div className="stat-value">{inConsultCount}</div>
            <div className="stat-label">In Progress</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-green">
            <CheckCircle2 size={20} />
          </div>
          <div>
            <div className="stat-value">{completedCount}</div>
            <div className="stat-label">Completed</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-grey">
            <XCircle size={20} />
          </div>
          <div>
            <div className="stat-value">{cancelledCount}</div>
            <div className="stat-label">Cancelled</div>
          </div>
        </div>
      </section>

      {/* Error State */}
      {!loading && error && (
        <div className="error-state-card" role="alert">
          <AlertCircle size={32} className="error-state-icon" />
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => loadDashboard()}
          >
            Retry
          </button>
        </div>
      )}

      {/* Visual Analytics */}
      {!loading && !error && appointments.length > 0 && (
        <AppointmentAnalytics appointments={appointments} />
      )}

      {/* Consultation Workflow (Desktop Kanban / Mobile Tabs / Calendar View) */}
      {!loading && !error && (
        <section className="section-card workflow-section">
          <div className="section-header-row">
            <h2 className="section-heading">Patient Consultation Workflow</h2>
            <div className="header-actions-group">
              <div className="view-toggle" role="group" aria-label="View mode">
                <button
                  type="button"
                  className={`view-toggle-btn ${
                    viewMode === "list" ? "view-toggle-active" : ""
                  }`}
                  onClick={() => setViewMode("list")}
                >
                  <LayoutList size={15} />
                  <span>List View</span>
                </button>
                <button
                  type="button"
                  className={`view-toggle-btn ${
                    viewMode === "calendar" ? "view-toggle-active" : ""
                  }`}
                  onClick={() => setViewMode("calendar")}
                >
                  <Calendar size={15} />
                  <span>Calendar View</span>
                </button>
              </div>
              <span className="placeholder-tag">
                {appointments.length} Assigned Appointments
              </span>
            </div>
          </div>

          {viewMode === "calendar" ? (
            <Suspense
              fallback={
                <div className="suspense-fallback-card">
                  <Loader2 size={24} className="spin suspense-spinner" />
                  <p className="suspense-text">Loading calendar view…</p>
                </div>
              }
            >
              <AppointmentCalendar
                appointments={appointments}
                isDoctorView
                onSelectAppointment={(appt) => setSelectedAppointment(appt)}
              />
            </Suspense>
          ) : (
            <>
              {/* Mobile status tabs */}
              <div className="mobile-workflow-tabs" role="tablist">
                {WORKFLOW_COLUMNS.map((col) => {
                  const count = appointments.filter(
                    (a) => a.status === col.key
                  ).length;
                  return (
                    <button
                      key={col.key}
                      type="button"
                      role="tab"
                      aria-selected={mobileTab === col.key}
                      className={`mobile-tab-btn ${
                        mobileTab === col.key ? "mobile-tab-active" : ""
                      }`}
                      onClick={() => setMobileTab(col.key)}
                    >
                      {col.label} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Desktop 5-column Kanban */}
              <div className="kanban-board">
                {WORKFLOW_COLUMNS.map((col) => {
                  const colItems = appointments.filter(
                    (a) => a.status === col.key
                  );
                  return (
                    <div
                      key={col.key}
                      className={`kanban-column ${
                        mobileTab === col.key
                          ? "kanban-column-mobile-active"
                          : ""
                      }`}
                    >
                      <div className="kanban-column-header">
                        <span>{col.label}</span>
                        <span className="kanban-count">{colItems.length}</span>
                      </div>

                      <div className="kanban-column-body">
                        {colItems.length === 0 ? (
                          <div className="kanban-empty">
                            No {col.label} visits
                          </div>
                        ) : (
                          colItems.map((appt) => renderWorkflowCard(appt, col))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* Doctor Availability Management */}
      <section className="section-card availability-section">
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
        </div>

        <div className="availability-grid">
          {doctors.map((doctor) => {
            const isUpdating = updatingDoctorId === doctor._id;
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
                  disabled={Boolean(updatingDoctorId)}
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
      </section>

      <AppointmentDetailsModal
        appointment={selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
      />

      <QrCheckInModal
        open={qrModalOpen}
        token={token}
        onClose={() => setQrModalOpen(false)}
        onUnauthorized={handleUnauthorized}
        onSuccess={(updated) => {
          setAppointments((prev) =>
            prev.map((a) =>
              a._id === updated._id ? { ...a, ...updated } : a
            )
          );
          setQrModalOpen(false);
          setFeedback({
            type: "success",
            message: `Patient checked in via QR for #${updated.appointmentNo}.`,
          });
        }}
      />
    </main>
  );
}
