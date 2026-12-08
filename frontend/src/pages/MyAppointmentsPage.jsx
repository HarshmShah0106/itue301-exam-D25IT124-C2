import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  Calendar,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Filter,
  LayoutList,
  Loader2,
  RefreshCw,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import AppointmentAnalytics from "../components/AppointmentAnalytics";
import AppointmentCard from "../components/AppointmentCard";
import AppointmentDetailsModal from "../components/AppointmentDetailsModal";
import RescheduleModal from "../components/RescheduleModal";
import { useAuth } from "../context/AuthContext";
import { apiGet, apiPatch } from "../services/api";

const AppointmentCalendar = lazy(() =>
  import("../components/AppointmentCalendar")
);

const STATUS_OPTIONS = [
  { value: "All", label: "All Statuses" },
  { value: "booked", label: "Booked" },
  { value: "checked-in", label: "Checked In" },
  { value: "in-consultation", label: "In Consultation" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const VISIT_TYPE_OPTIONS = [
  { value: "All", label: "All Visit Types" },
  { value: "in-person", label: "In-Person" },
  { value: "video", label: "Video" },
];

function formatDateDDMMYYYY(dateValue) {
  if (!dateValue) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(String(dateValue));
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(dateValue);
}

export default function MyAppointmentsPage() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState(false);

  const [statusFilter, setStatusFilter] = useState("All");
  const [visitTypeFilter, setVisitTypeFilter] = useState("All");
  const [retryCount, setRetryCount] = useState(0);

  // Cancellation modal, reschedule modal, details modal & view mode
  const [appointmentToCancel, setAppointmentToCancel] = useState(null);
  const [appointmentToReschedule, setAppointmentToReschedule] = useState(null);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [viewMode, setViewMode] = useState("list"); // "list" | "calendar"
  const [cancelling, setCancelling] = useState(false);
  const [toast, setToast] = useState(null);

  const handleUnauthorized = useCallback(() => {
    setAppointments([]);
    logout();
    navigate("/", { replace: true });
  }, [logout, navigate]);

  // Initial fetch
  useEffect(() => {
    if (!token) {
      handleUnauthorized();
      return;
    }

    const controller = new AbortController();
    let isMounted = true;

    async function loadAppointments() {
      setLoading(true);
      setError("");

      try {
        const result = await apiGet("/appointments/my", {
          token,
          signal: controller.signal,
        });
        if (isMounted) {
          setAppointments(Array.isArray(result?.data) ? result.data : []);
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (!isMounted) return;

        if (err?.status === 401) {
          handleUnauthorized();
          return;
        }
        setError("Unable to load your appointments. Please try again.");
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadAppointments();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [token, retryCount, handleUnauthorized]);

  // Lightweight background sync: manual refresh, tab focus, and controlled 30s polling while visible
  const syncAppointments = useCallback(async () => {
    if (!token || document.visibilityState !== "visible") return;
    setSyncing(true);
    try {
      const result = await apiGet("/appointments/my", { token });
      if (Array.isArray(result?.data)) {
        setAppointments(result.data);
      }
    } catch (err) {
      if (err?.status === 401) {
        handleUnauthorized();
      }
    } finally {
      setSyncing(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    function handleVisibilityOrFocus() {
      if (document.visibilityState === "visible") {
        syncAppointments();
      }
    }

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    const intervalId = window.setInterval(syncAppointments, 30000);

    return () => {
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [syncAppointments]);

  // Auto-dismiss toast after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Derived filtered list during rendering (no separate filtered state)
  const filteredAppointments = appointments.filter(
    (appointment) =>
      (statusFilter === "All" || appointment.status === statusFilter) &&
      (visitTypeFilter === "All" || appointment.visitType === visitTypeFilter)
  );

  const hasActiveFilters = statusFilter !== "All" || visitTypeFilter !== "All";

  function handleResetFilters() {
    setStatusFilter("All");
    setVisitTypeFilter("All");
  }

  // Triggered by AppointmentCard's onCancel(appointmentNo)
  function handleRequestCancel(appointmentNo) {
    const target = appointments.find(
      (a) => a.appointmentNo === appointmentNo
    );
    if (target) {
      setAppointmentToCancel(target);
    }
  }

  async function handleConfirmCancellation() {
    if (!appointmentToCancel || cancelling) return;

    setCancelling(true);
    try {
      const result = await apiPatch(
        `/appointments/${appointmentToCancel._id}/cancel`,
        undefined,
        { token }
      );
      const updatedAppointment = result?.data;

      if (updatedAppointment) {
        setAppointments((previous) =>
          previous.map((appointment) =>
            appointment._id === updatedAppointment._id
              ? {
                  ...appointment,
                  ...updatedAppointment,
                  doctorId:
                    typeof updatedAppointment.doctorId === "object" &&
                    updatedAppointment.doctorId !== null
                      ? updatedAppointment.doctorId
                      : appointment.doctorId,
                }
              : appointment
          )
        );
      }

      setToast({
        type: "success",
        message: `Appointment #${appointmentToCancel.appointmentNo} has been cancelled.`,
      });
      setAppointmentToCancel(null);
    } catch (err) {
      if (err?.status === 401) {
        setAppointmentToCancel(null);
        handleUnauthorized();
        return;
      }
      setToast({
        type: "error",
        message:
          err?.message || "Could not cancel appointment. Please try again.",
      });
      setAppointmentToCancel(null);
    } finally {
      setCancelling(false);
    }
  }

  const totalCount = appointments.length;
  const upcomingCount = appointments.filter(
    (a) => a.status === "booked"
  ).length;
  const checkedInCount = appointments.filter(
    (a) => a.status === "checked-in"
  ).length;
  const inConsultationCount = appointments.filter(
    (a) => a.status === "in-consultation"
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;
  const cancelledCount = appointments.filter(
    (a) => a.status === "cancelled"
  ).length;

  return (
    <main className="page-container container">
      {/* Toast notification */}
      {toast && (
        <div
          className={`toast-banner ${
            toast.type === "error" ? "toast-error" : "toast-success"
          }`}
          role="status"
        >
          <div className="toast-content">
            {toast.type === "error" ? (
              <AlertCircle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <div className="page-header page-header-flex">
        <div>
          <h1 className="page-title">Welcome back, {user?.name}</h1>
          <p className="page-subtitle">
            Track your live appointment lifecycle, manage upcoming visits, and
            review consultation history.
          </p>
        </div>

        <div className="header-actions-group">
          <button
            type="button"
            className="btn-secondary"
            onClick={syncAppointments}
            disabled={loading || syncing}
          >
            <RefreshCw size={16} className={syncing ? "spin" : ""} />
            <span>{syncing ? "Syncing…" : "Refresh"}</span>
          </button>

          <Link to="/book" className="btn-primary">
            <CalendarPlus size={18} />
            <span>Book New Appointment</span>
          </Link>
        </div>
      </div>

      {/* Data-driven Summary Metric Cards */}
      <section className="stats-grid-6" aria-label="Appointment summary">
        <div className="stat-card">
          <div className="stat-icon stat-icon-navy">
            <ClipboardList size={20} />
          </div>
          <div>
            <div className="stat-value">{totalCount}</div>
            <div className="stat-label">Total</div>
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
            <div className="stat-value">{inConsultationCount}</div>
            <div className="stat-label">Active</div>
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

      {/* Visual Analytics */}
      {!loading && !error && appointments.length > 0 && (
        <AppointmentAnalytics appointments={appointments} />
      )}

      {/* Filter toolbar */}
      {!loading && !error && appointments.length > 0 && (
        <section className="filter-toolbar" aria-label="Filter appointments">
          <div className="filter-toolbar-left">
            <span className="filter-label-group">
              <Filter size={16} />
              <span>Filter</span>
            </span>

            <div className="filter-controls">
              <select
                aria-label="Filter by status"
                className="filter-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by visit type"
                className="filter-select"
                value={visitTypeFilter}
                onChange={(e) => setVisitTypeFilter(e.target.value)}
              >
                {VISIT_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn-clear-filters"
                  onClick={handleResetFilters}
                >
                  <RotateCcw size={14} />
                  <span>Clear Filters</span>
                </button>
              )}
            </div>
          </div>

          <div className="filter-toolbar-right">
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

            <div className="filter-count">
              Showing <strong>{filteredAppointments.length}</strong> of{" "}
              <strong>{appointments.length}</strong> appointments
            </div>
          </div>
        </section>
      )}

      {/* Loading skeleton cards */}
      {loading && (
        <section
          className="appointments-grid"
          aria-label="Loading appointments"
        >
          {[1, 2, 3].map((item) => (
            <div key={item} className="appointment-card skeleton-card">
              <div className="skeleton-header">
                <div className="skeleton-circle" />
                <div className="skeleton-lines">
                  <div className="skeleton-line skeleton-line-lg" />
                  <div className="skeleton-line skeleton-line-sm" />
                </div>
                <div className="skeleton-pill" />
              </div>
              <div className="skeleton-body">
                <div className="skeleton-line" />
                <div className="skeleton-line" />
                <div className="skeleton-line skeleton-line-md" />
              </div>
              <div className="skeleton-footer">
                <div className="skeleton-line skeleton-line-sm" />
                <div className="skeleton-pill" />
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Error state */}
      {!loading && error && (
        <section className="error-state-card" role="alert">
          <div className="error-state-icon">
            <AlertCircle size={36} />
          </div>
          <h2>Something went wrong</h2>
          <p>{error}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setRetryCount((c) => c + 1)}
          >
            <RefreshCw size={16} />
            <span>Retry</span>
          </button>
        </section>
      )}

      {/* Empty state: no appointments at all */}
      {!loading && !error && appointments.length === 0 && (
        <section className="empty-state-card">
          <Calendar size={42} className="empty-state-icon" />
          <h2>No appointments available</h2>
          <p>
            You do not have any scheduled consultations yet. Book your first
            appointment with a MediSlot specialist.
          </p>
          <Link to="/book" className="btn-primary">
            <CalendarPlus size={18} />
            <span>Book Appointment</span>
          </Link>
        </section>
      )}

      {/* Empty state: appointments exist, but filters match none */}
      {!loading &&
        !error &&
        appointments.length > 0 &&
        filteredAppointments.length === 0 && (
          <section className="empty-state-card">
            <Filter size={38} className="empty-state-icon" />
            <h2>No matching appointments</h2>
            <p>
              No appointments match your current status or visit type filters.
              Try resetting your filters to view all appointments.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={handleResetFilters}
            >
              <RotateCcw size={16} />
              <span>Clear Filters</span>
            </button>
          </section>
        )}

      {/* Appointment cards grid or Calendar View */}
      {!loading && !error && filteredAppointments.length > 0 && (
        viewMode === "calendar" ? (
          <Suspense
            fallback={
              <div className="suspense-fallback-card">
                <Loader2 size={24} className="spin suspense-spinner" />
                <p className="suspense-text">Loading calendar view…</p>
              </div>
            }
          >
            <AppointmentCalendar
              appointments={filteredAppointments}
              onSelectAppointment={(appt) => setSelectedAppointment(appt)}
            />
          </Suspense>
        ) : (
          <section
            className="appointments-grid"
            aria-label="Your appointments list"
          >
            {filteredAppointments.map((appointment) => (
              <AppointmentCard
                key={appointment._id}
                appointmentNo={appointment.appointmentNo}
                doctorName={appointment.doctorId?.name || "Assigned Specialist"}
                specialization={appointment.doctorId?.specialization}
                date={appointment.date}
                timeSlot={appointment.timeSlot}
                visitType={appointment.visitType}
                status={appointment.status}
                fee={appointment.fee}
                statusHistory={appointment.statusHistory}
                onCancel={handleRequestCancel}
                onReschedule={() => setAppointmentToReschedule(appointment)}
                onViewDetails={() => setSelectedAppointment(appointment)}
              />
            ))}
          </section>
        )
      )}

      {/* Reschedule Modal */}
      <RescheduleModal
        appointment={appointmentToReschedule}
        token={token}
        onClose={() => setAppointmentToReschedule(null)}
        onUnauthorized={handleUnauthorized}
        onSuccess={(updated) => {
          setAppointments((prev) =>
            prev.map((a) =>
              a._id === updated._id ? { ...a, ...updated } : a
            )
          );
          setAppointmentToReschedule(null);
          setToast({
            type: "success",
            message: `Appointment #${updated.appointmentNo} rescheduled successfully.`,
          });
        }}
      />

      {/* Appointment Details Modal */}
      <AppointmentDetailsModal
        appointment={selectedAppointment}
        onClose={() => setSelectedAppointment(null)}
      />

      {/* Cancellation Confirmation Modal */}
      {appointmentToCancel && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-modal-title"
        >
          <div className="modal-card">
            <div className="modal-header">
              <div className="modal-icon-warn">
                <AlertCircle size={22} />
              </div>
              <div>
                <h2 id="cancel-modal-title" className="modal-title">
                  Cancel Appointment?
                </h2>
                <p className="modal-subtitle">
                  This action cannot be undone. Your slot will be released.
                </p>
              </div>
            </div>

            <div className="modal-details-box">
              <div className="modal-detail-row">
                <span>Doctor</span>
                <strong>
                  {appointmentToCancel.doctorId?.name || "Assigned Specialist"}
                </strong>
              </div>
              <div className="modal-detail-row">
                <span>Appointment No</span>
                <strong>#{appointmentToCancel.appointmentNo}</strong>
              </div>
              <div className="modal-detail-row">
                <span>Date &amp; Time</span>
                <strong>
                  {formatDateDDMMYYYY(appointmentToCancel.date)} at{" "}
                  {appointmentToCancel.timeSlot}
                </strong>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setAppointmentToCancel(null)}
                disabled={cancelling}
              >
                Keep Appointment
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmCancellation}
                disabled={cancelling}
              >
                {cancelling ? (
                  <>
                    <Loader2 size={16} className="spin" />
                    <span>Cancelling…</span>
                  </>
                ) : (
                  <span>Confirm Cancellation</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
