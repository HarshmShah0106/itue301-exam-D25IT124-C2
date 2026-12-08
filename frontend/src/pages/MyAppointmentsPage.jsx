import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  XCircle,
} from "lucide-react";
import AppointmentCard from "../components/AppointmentCard";
import { useAuth } from "../context/AuthContext";
import {
  getStoredAppointments,
  saveStoredAppointments,
} from "../data/mockData";

export default function MyAppointmentsPage() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState(() =>
    getStoredAppointments()
  );

  // Parent-level cancellation handler passed down to AppointmentCard via props
  function handleCancelAppointment(appointmentNo) {
    setAppointments((prevAppointments) => {
      const updated = prevAppointments.map((appt) =>
        appt.appointmentNo === appointmentNo
          ? { ...appt, status: "cancelled" }
          : appt
      );
      saveStoredAppointments(updated);
      return updated;
    });
  }

  const totalCount = appointments.length;
  const bookedCount = appointments.filter((a) => a.status === "booked").length;
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;
  const cancelledCount = appointments.filter(
    (a) => a.status === "cancelled"
  ).length;

  return (
    <main className="page-container container">
      <div className="page-header page-header-flex">
        <div>
          <h1 className="page-title">Welcome back, {user?.name}</h1>
          <p className="page-subtitle">
            Manage your upcoming clinic visits, video consultations, and past
            appointment history.
          </p>
        </div>

        <Link to="/book" className="btn-primary">
          <CalendarPlus size={18} />
          <span>Book New Appointment</span>
        </Link>
      </div>

      {/* Summary metric cards */}
      <section className="stats-grid" aria-label="Appointment summary">
        <div className="stat-card">
          <div className="stat-icon stat-icon-navy">
            <ClipboardList size={20} />
          </div>
          <div>
            <div className="stat-value">{totalCount}</div>
            <div className="stat-label">Total Appointments</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <CalendarCheck size={20} />
          </div>
          <div>
            <div className="stat-value">{bookedCount}</div>
            <div className="stat-label">Booked</div>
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

      {/* Appointments Grid or Empty State */}
      {appointments.length === 0 ? (
        <section className="empty-state-card">
          <ClipboardList size={40} className="empty-state-icon" />
          <h2>No appointments yet</h2>
          <p>
            You have not booked any consultations yet. Schedule your first visit
            with a MediSlot specialist.
          </p>
          <Link to="/book" className="btn-primary">
            <CalendarPlus size={18} />
            <span>Book New Appointment</span>
          </Link>
        </section>
      ) : (
        <section
          className="appointments-grid"
          aria-label="Your appointments list"
        >
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.appointmentNo}
              appointmentNo={appointment.appointmentNo}
              doctorName={appointment.doctorName}
              date={appointment.date}
              timeSlot={appointment.timeSlot}
              visitType={appointment.visitType}
              status={appointment.status}
              fee={appointment.fee}
              onCancel={handleCancelAppointment}
            />
          ))}
        </section>
      )}
    </main>
  );
}
