import {
  Activity,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getStoredAppointments } from "../data/mockData";

export default function DoctorPanel() {
  const { user } = useAuth();
  const appointments = getStoredAppointments();

  const activeQueueCount = appointments.filter(
    (a) =>
      a.status === "booked" ||
      a.status === "checked-in" ||
      a.status === "in-consultation"
  ).length;
  const checkedInCount = appointments.filter(
    (a) => a.status === "checked-in"
  ).length;
  const completedCount = appointments.filter(
    (a) => a.status === "completed"
  ).length;

  return (
    <main className="page-container container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctor Dashboard</h1>
          <p className="page-subtitle">
            Welcome, {user?.name}. Review your clinic queue, consultation
            statuses, and availability schedule.
          </p>
        </div>
      </div>

      {/* Overview cards */}
      <section className="stats-grid" aria-label="Doctor overview">
        <div className="stat-card">
          <div className="stat-icon stat-icon-navy">
            <Users size={20} />
          </div>
          <div>
            <div className="stat-value">{appointments.length}</div>
            <div className="stat-label">Total Clinic Slots</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-blue">
            <Activity size={20} />
          </div>
          <div>
            <div className="stat-value">{activeQueueCount}</div>
            <div className="stat-label">Active Queue</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon stat-icon-teal">
            <ClipboardCheck size={20} />
          </div>
          <div>
            <div className="stat-value">{checkedInCount}</div>
            <div className="stat-label">Checked-in Patients</div>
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
      </section>

      {/* Task 1 Placeholders for future tasks */}
      <div className="doctor-panel-grid">
        <section className="section-card placeholder-card">
          <div className="placeholder-header">
            <span className="placeholder-icon">
              <ClipboardCheck size={20} />
            </span>
            <div>
              <h2 className="section-heading">Appointment Status Updates</h2>
              <span className="placeholder-tag">Coming in Later Tasks</span>
            </div>
          </div>
          <p className="placeholder-desc">
            Interactive patient check-in, in-consultation transitions, and
            completion controls will be connected to the backend workflow here.
          </p>
          <div className="placeholder-preview-list">
            <div className="placeholder-preview-item">
              <span>#MS-1003 · 11:00 · In-Person</span>
              <span className="status-badge status-badge-teal">Checked-in</span>
            </div>
            <div className="placeholder-preview-item">
              <span>#MS-1004 · 10:00 · Video</span>
              <span className="status-badge status-badge-orange">
                In Consultation
              </span>
            </div>
          </div>
        </section>

        <section className="section-card placeholder-card">
          <div className="placeholder-header">
            <span className="placeholder-icon">
              <CalendarClock size={20} />
            </span>
            <div>
              <h2 className="section-heading">Doctor Availability</h2>
              <span className="placeholder-tag">Coming in Later Tasks</span>
            </div>
          </div>
          <p className="placeholder-desc">
            Configure weekly clinic hours, block leave dates, and manage slot
            capacities for in-person and video consultations.
          </p>
          <div className="placeholder-preview-list">
            <div className="placeholder-preview-item">
              <span>Morning Clinic Shift</span>
              <span className="availability-pill">09:00 – 12:30</span>
            </div>
            <div className="placeholder-preview-item">
              <span>Active Clinic Days</span>
              <span className="availability-pill">Mon, Wed, Fri, Sat</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
