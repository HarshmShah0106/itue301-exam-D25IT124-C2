import {
  Building2,
  Calendar,
  CalendarClock,
  Clock,
  Eye,
  Video,
  XCircle,
} from "lucide-react";
import AppointmentTimeline from "./AppointmentTimeline";

// Object-based status colour map as required
const STATUS_CONFIG = {
  booked: {
    label: "Booked",
    className: "status-badge-blue",
  },
  "checked-in": {
    label: "Checked-in",
    className: "status-badge-teal",
  },
  "in-consultation": {
    label: "In Consultation",
    className: "status-badge-orange",
  },
  completed: {
    label: "Completed",
    className: "status-badge-green",
  },
  cancelled: {
    label: "Cancelled",
    className: "status-badge-grey",
  },
};

// Format ISO date (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss.sssZ) as DD/MM/YYYY
function formatDateDDMMYYYY(dateValue) {
  if (!dateValue) return "";
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(String(dateValue));
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return String(dateValue);
  const day = String(parsed.getDate()).padStart(2, "0");
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

// Extract up to 2 initials from doctor name (ignoring "Dr." prefix)
function getDoctorInitials(doctorName) {
  if (!doctorName) return "DR";
  const parts = doctorName
    .replace(/^Dr\.?\s+/i, "")
    .trim()
    .split(/\s+/);
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

// Reusable presentational component — receives all data via props
export default function AppointmentCard({
  appointmentNo,
  doctorName,
  specialization,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  statusHistory = [],
  onCancel,
  onReschedule,
  onViewDetails,
}) {
  const statusInfo = STATUS_CONFIG[status] || {
    label: status,
    className: "status-badge-grey",
  };
  const isVideo = visitType === "video";
  const canCancel = status === "booked";

  return (
    <article className="appointment-card">
      <div className="appointment-card-header">
        <div className="doctor-identity">
          <div className="doctor-avatar" aria-hidden="true">
            {getDoctorInitials(doctorName)}
          </div>
          <div>
            <h3 className="appointment-doctor-name">{doctorName}</h3>
            <span className="appointment-no">
              #{appointmentNo}
              {specialization ? ` · ${specialization}` : ""}
            </span>
          </div>
        </div>

        <span className={`status-badge ${statusInfo.className}`}>
          {statusInfo.label}
        </span>
      </div>

      {/* Compact visual lifecycle timeline */}
      <AppointmentTimeline
        status={status}
        statusHistory={statusHistory}
        compact
      />

      <div className="appointment-meta-grid">
        <div className="appointment-meta-item">
          <Calendar size={16} className="meta-icon" />
          <span>{formatDateDDMMYYYY(date)}</span>
        </div>

        <div className="appointment-meta-item">
          <Clock size={16} className="meta-icon" />
          <span>{timeSlot}</span>
        </div>

        <div className="appointment-meta-item">
          {isVideo ? (
            <Video size={16} className="meta-icon meta-icon-teal" />
          ) : (
            <Building2 size={16} className="meta-icon" />
          )}
          <span className="visit-type-text">
            {isVideo ? "Video Consultation" : "In-Person Clinic"}
          </span>
          {isVideo && <span className="video-badge">VIDEO</span>}
        </div>
      </div>

      <div className="appointment-card-footer">
        <div className="appointment-fee">
          <span className="fee-label">Consultation Fee</span>
          <span className="fee-value">₹{fee}</span>
        </div>

        <div className="appointment-card-actions">
          {onViewDetails && (
            <button
              type="button"
              className="btn-outline-sm"
              onClick={onViewDetails}
            >
              <Eye size={15} />
              <span>View Details</span>
            </button>
          )}

          {canCancel && onReschedule && (
            <button
              type="button"
              className="btn-outline-sm"
              onClick={onReschedule}
            >
              <CalendarClock size={15} />
              <span>Reschedule</span>
            </button>
          )}

          {canCancel && (
            <button
              type="button"
              className="btn-cancel-appointment"
              onClick={() => onCancel(appointmentNo)}
            >
              <XCircle size={16} />
              <span>Cancel</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
