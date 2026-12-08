import {
  CalendarCheck,
  Check,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Stethoscope,
} from "lucide-react";

const LIFECYCLE_STAGES = [
  {
    key: "booked",
    label: "Booked",
    tooltip: "Appointment slot confirmed and reserved.",
    Icon: CalendarCheck,
  },
  {
    key: "checked-in",
    label: "Checked In",
    tooltip: "Patient has arrived and checked in for the visit.",
    Icon: ClipboardCheck,
  },
  {
    key: "in-consultation",
    label: "In Consultation",
    tooltip: "Doctor is currently consulting with the patient.",
    Icon: Stethoscope,
  },
  {
    key: "completed",
    label: "Completed",
    tooltip: "Consultation has finished.",
    Icon: CircleCheck,
  },
];

function formatHistoryTimestamp(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStageTimestamp(statusHistory, stageKey) {
  if (!Array.isArray(statusHistory)) return null;
  const entry = statusHistory.find((item) => item.status === stageKey);
  return entry ? formatHistoryTimestamp(entry.timestamp) : null;
}

export default function AppointmentTimeline({
  status,
  statusHistory = [],
  compact = false,
}) {
  const isCancelled = status === "cancelled";

  // Cancelled appointments branch directly from Booked without showing completed consultation stages
  if (isCancelled) {
    const bookedTime = getStageTimestamp(statusHistory, "booked");
    const cancelledTime = getStageTimestamp(statusHistory, "cancelled");

    return (
      <div
        className={`timeline-root timeline-cancelled ${
          compact ? "timeline-compact" : "timeline-expanded"
        }`}
        aria-label="Appointment lifecycle timeline: Cancelled"
      >
        <div
          className="timeline-step timeline-step-done"
          title="Appointment was initially booked."
        >
          <div className="timeline-node-row">
            <span className="timeline-circle timeline-circle-done">
              <Check size={compact ? 12 : 14} />
            </span>
            <span className="timeline-connector timeline-connector-cancelled" />
          </div>
          <div className="timeline-text">
            <span className="timeline-label">Booked</span>
            {!compact && (
              <span className="timeline-time">
                {bookedTime || "Timestamp unavailable"}
              </span>
            )}
          </div>
        </div>

        <div
          className="timeline-step timeline-step-cancelled"
          title="Appointment was cancelled before consultation."
        >
          <div className="timeline-node-row">
            <span className="timeline-circle timeline-circle-cancelled">
              <CircleX size={compact ? 13 : 15} />
            </span>
          </div>
          <div className="timeline-text">
            <span className="timeline-label">Cancelled</span>
            {!compact && (
              <span className="timeline-time">
                {cancelledTime || "Timestamp unavailable"}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currentIndex = LIFECYCLE_STAGES.findIndex((s) => s.key === status);

  return (
    <div
      className={`timeline-root ${
        compact ? "timeline-compact" : "timeline-expanded"
      }`}
      aria-label={`Appointment lifecycle timeline: ${status}`}
    >
      {LIFECYCLE_STAGES.map((stage, index) => {
        const isCompleted =
          status === "completed" ? true : index < currentIndex;
        const isCurrent = status !== "completed" && index === currentIndex;
        const stateClass = isCompleted
          ? "timeline-step-done"
          : isCurrent
          ? `timeline-step-current timeline-current-${stage.key}`
          : "timeline-step-pending";
        const connectorDone =
          status === "completed" || index < currentIndex;
        const StageIcon = stage.Icon;
        const timestamp = getStageTimestamp(statusHistory, stage.key);

        return (
          <div
            key={stage.key}
            className={`timeline-step ${stateClass}`}
            title={stage.tooltip}
          >
            <div className="timeline-node-row">
              <span
                className={`timeline-circle ${
                  isCompleted
                    ? "timeline-circle-done"
                    : isCurrent
                    ? `timeline-circle-current timeline-circle-${stage.key}`
                    : "timeline-circle-pending"
                }`}
              >
                {isCompleted ? (
                  <Check size={compact ? 12 : 14} />
                ) : (
                  <StageIcon size={compact ? 12 : 14} />
                )}
              </span>
              {index < LIFECYCLE_STAGES.length - 1 && (
                <span
                  className={`timeline-connector ${
                    connectorDone ? "timeline-connector-done" : ""
                  }`}
                />
              )}
            </div>

            <div className="timeline-text">
              <span className="timeline-label">{stage.label}</span>
              {!compact && (
                <span className="timeline-time">
                  {timestamp ||
                    (isCompleted || isCurrent
                      ? "Timestamp unavailable"
                      : "Pending")}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
