import { useEffect, useState } from "react";
import { AlertCircle, Calendar, Clock, Loader2, X } from "lucide-react";
import { apiGet, apiPatch } from "../services/api";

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

export default function RescheduleModal({
  appointment,
  token,
  onClose,
  onSuccess,
  onUnauthorized,
}) {
  const initialDate = appointment?.date
    ? String(appointment.date).slice(0, 10)
    : getTodayISO();

  const [newDate, setNewDate] = useState(initialDate);
  const [newTimeSlot, setNewTimeSlot] = useState("");
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!appointment) return;
    setNewDate(String(appointment.date).slice(0, 10));
    setNewTimeSlot("");
    setError("");
  }, [appointment]);

  useEffect(() => {
    if (!appointment || !newDate) return;
    const doctorId = appointment.doctorId?._id || appointment.doctorId;
    if (!doctorId) return;

    const controller = new AbortController();
    let mounted = true;

    async function loadSlots() {
      setSlotsLoading(true);
      try {
        const res = await apiGet(`/doctors/${doctorId}/slots?date=${newDate}`, {
          token,
          signal: controller.signal,
        });
        if (mounted) {
          setSlots(res?.data?.slots || []);
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (mounted) {
          setError(err?.message || "Unable to load available slots.");
        }
      } finally {
        if (mounted) setSlotsLoading(false);
      }
    }

    loadSlots();
    return () => {
      mounted = false;
      controller.abort();
    };
  }, [appointment, newDate, token]);

  if (!appointment) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!newDate || !newTimeSlot || submitting) return;

    setSubmitting(true);
    setError("");
    try {
      const res = await apiPatch(
        `/appointments/${appointment._id}/reschedule`,
        { date: newDate, timeSlot: newTimeSlot },
        { token }
      );
      if (res?.data) {
        onSuccess(res.data);
      }
    } catch (err) {
      if (err?.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err?.message || "Unable to reschedule appointment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header modal-header-between">
          <div>
            <h2 id="reschedule-modal-title" className="modal-title">
              Reschedule #{appointment.appointmentNo}
            </h2>
            <p className="modal-subtitle">
              {appointment.doctorId?.name || "Specialist"} ·{" "}
              {appointment.visitType === "video"
                ? "Video Consultation"
                : "In-Person Clinic"}{" "}
              · ₹{appointment.fee}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close reschedule modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-details-box">
          <div className="modal-detail-row">
            <span>Current Schedule</span>
            <strong>
              {formatDateDDMMYYYY(appointment.date)} at {appointment.timeSlot}
            </strong>
          </div>
        </div>

        {error && (
          <div className="form-error-banner" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div className="form-group">
            <label htmlFor="reschedule-date" className="form-label">
              New Appointment Date
            </label>
            <div className="input-with-icon">
              <Calendar size={17} className="input-icon" />
              <input
                id="reschedule-date"
                type="date"
                className="form-input"
                min={getTodayISO()}
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  setNewTimeSlot("");
                  setError("");
                }}
              />
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">Available Time Slots</span>
            {slotsLoading ? (
              <div className="slot-loading-inline">
                <Loader2 size={16} className="spin" />
                <span>Checking live slot availability…</span>
              </div>
            ) : (
              <div className="time-slot-grid">
                {slots.map((slot) => {
                  const isSelected = newTimeSlot === slot.timeSlot;
                  return (
                    <button
                      key={slot.timeSlot}
                      type="button"
                      disabled={!slot.isAvailable}
                      title={slot.availabilityReason || "Available"}
                      className={`time-slot-btn ${
                        isSelected ? "time-slot-selected" : ""
                      } ${
                        !slot.isAvailable
                          ? `time-slot-disabled slot-reason-${(
                              slot.availabilityReason || "unavailable"
                            ).toLowerCase()}`
                          : ""
                      }`}
                      onClick={() => {
                        setNewTimeSlot(slot.timeSlot);
                        setError("");
                      }}
                    >
                      <Clock size={14} />
                      <span>{slot.timeSlot}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={!newDate || !newTimeSlot || submitting}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span>Rescheduling…</span>
                </>
              ) : (
                <span>Confirm Reschedule</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
