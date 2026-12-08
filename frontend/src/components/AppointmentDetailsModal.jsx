import { useEffect } from "react";
import { Building2, Calendar, Clock, Info, Video, X } from "lucide-react";
import AppointmentTimeline from "./AppointmentTimeline";

function formatDateDDMMYYYY(dateValue) {
  if (!dateValue) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(String(dateValue));
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return String(dateValue);
}

function formatDateTime(isoString) {
  if (!isoString) return "Timestamp unavailable";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Timestamp unavailable";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getInstructions(status, visitType) {
  if (status === "booked") {
    return visitType === "video"
      ? "Prepare your medical notes and join the video consultation 5 minutes before your scheduled slot."
      : "Please arrive at the clinic reception 10 minutes before your scheduled slot for check-in.";
  }
  if (status === "checked-in") {
    return "You are checked in. Please wait briefly while the doctor finishes with the previous patient.";
  }
  if (status === "in-consultation") {
    return "Your consultation is currently in progress with the specialist.";
  }
  if (status === "completed") {
    return "Your consultation is complete. Thank you for choosing MediSlot.";
  }
  return "This appointment was cancelled. You can book a new slot anytime from the Book Appointment page.";
}

export default function AppointmentDetailsModal({ appointment, onClose }) {
  useEffect(() => {
    if (!appointment) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appointment, onClose]);

  if (!appointment) return null;

  const isVideo = appointment.visitType === "video";
  const originalFee = isVideo
    ? Math.round(appointment.fee / 0.8)
    : appointment.fee;
  const discount = isVideo ? originalFee - appointment.fee : 0;
  const history = Array.isArray(appointment.statusHistory)
    ? appointment.statusHistory
    : [];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-card-lg">
        <div className="modal-header modal-header-between">
          <div>
            <h2 id="details-modal-title" className="modal-title">
              Appointment #{appointment.appointmentNo}
            </h2>
            <p className="modal-subtitle">
              {appointment.doctorId?.name || "Assigned Specialist"}
              {appointment.doctorId?.specialization
                ? ` · ${appointment.doctorId.specialization}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close details"
          >
            <X size={18} />
          </button>
        </div>

        {/* Expanded Lifecycle Timeline */}
        <div className="details-section">
          <h3 className="details-section-title">Appointment Lifecycle</h3>
          <AppointmentTimeline
            status={appointment.status}
            statusHistory={history}
          />
        </div>

        {/* Schedule & Visit Metadata */}
        <div className="modal-details-box">
          <div className="modal-detail-row">
            <span className="detail-with-icon">
              <Calendar size={14} /> Date
            </span>
            <strong>{formatDateDDMMYYYY(appointment.date)}</strong>
          </div>
          <div className="modal-detail-row">
            <span className="detail-with-icon">
              <Clock size={14} /> Time Slot
            </span>
            <strong>{appointment.timeSlot}</strong>
          </div>
          <div className="modal-detail-row">
            <span className="detail-with-icon">
              {isVideo ? <Video size={14} /> : <Building2 size={14} />} Visit
              Type
            </span>
            <strong>
              {isVideo ? "Video Consultation" : "In-Person Clinic"}
            </strong>
          </div>
          {appointment.patientId?.name && (
            <div className="modal-detail-row">
              <span>Patient</span>
              <strong>
                {appointment.patientId.name}
                {appointment.patientId.phone
                  ? ` (${appointment.patientId.phone})`
                  : ""}
              </strong>
            </div>
          )}
        </div>

        {/* Fee Breakdown */}
        <div className="modal-details-box">
          <div className="modal-detail-row">
            <span>Standard Consultation Fee</span>
            <strong>₹{originalFee}</strong>
          </div>
          {isVideo && (
            <div className="modal-detail-row summary-discount-row">
              <span>Video Consultation Discount (20%)</span>
              <strong>-₹{discount}</strong>
            </div>
          )}
          <div className="modal-detail-row">
            <span>Total Paid / Payable</span>
            <strong>₹{appointment.fee}</strong>
          </div>
        </div>

        {/* Instructions */}
        <div className="instructions-box">
          <Info size={16} className="instructions-icon" />
          <p>{getInstructions(appointment.status, appointment.visitType)}</p>
        </div>

        {/* Status History */}
        <div className="details-section">
          <h3 className="details-section-title">Status History</h3>
          {history.length > 0 ? (
            <ul className="history-list">
              {history.map((entry, idx) => (
                <li key={`${entry.status}-${idx}`} className="history-item">
                  <span className="history-status">{entry.status}</span>
                  <span className="history-time">
                    {formatDateTime(entry.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="history-empty">
              Current status: <strong>{appointment.status}</strong> (historical
              timestamps unavailable for older records).
            </p>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
