import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STATUS_DOT_CLASS = {
  booked: "cal-event-blue",
  "checked-in": "cal-event-teal",
  "in-consultation": "cal-event-orange",
  completed: "cal-event-green",
  cancelled: "cal-event-grey",
};

function toISODate(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(
    2,
    "0"
  )}`;
}

export default function AppointmentCalendar({
  appointments = [],
  onSelectAppointment,
  isDoctorView = false,
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const todayISO = toISODate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i += 1) {
    cells.push({ empty: true, key: `empty-${i}` });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = toISODate(viewYear, viewMonth, day);
    const dayAppointments = appointments.filter((a) =>
      String(a.date).startsWith(iso)
    );
    cells.push({
      empty: false,
      key: iso,
      day,
      iso,
      isToday: iso === todayISO,
      items: dayAppointments,
    });
  }

  return (
    <section className="section-card calendar-section" aria-label="Calendar view">
      <div className="calendar-header">
        <h2 className="section-heading">{monthLabel}</h2>
        <div className="calendar-nav">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={handleToday}
          >
            Today
          </button>
          <button
            type="button"
            className="btn-outline-sm"
            onClick={handlePrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="btn-outline-sm"
            onClick={handleNextMonth}
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS.map((day) => (
          <div key={day} className="calendar-weekday">
            {day}
          </div>
        ))}

        {cells.map((cell) =>
          cell.empty ? (
            <div key={cell.key} className="calendar-cell calendar-cell-empty" />
          ) : (
            <div
              key={cell.key}
              className={`calendar-cell ${
                cell.isToday ? "calendar-cell-today" : ""
              }`}
            >
              <div className="calendar-day-num">{cell.day}</div>
              <div className="calendar-events">
                {cell.items.map((appt) => (
                  <button
                    key={appt._id}
                    type="button"
                    className={`cal-event-pill ${
                      STATUS_DOT_CLASS[appt.status] || "cal-event-grey"
                    }`}
                    onClick={() => onSelectAppointment?.(appt)}
                    title={`#${appt.appointmentNo} · ${appt.timeSlot} · ${appt.status}`}
                  >
                    <span>{appt.timeSlot}</span>
                    <span className="cal-event-name">
                      {isDoctorView
                        ? appt.patientId?.name || appt.appointmentNo
                        : appt.doctorId?.name || appt.appointmentNo}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )
        )}
      </div>
    </section>
  );
}
