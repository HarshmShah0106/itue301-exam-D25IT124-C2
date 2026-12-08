import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Bot,
  Calendar,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiGet, apiPatch, apiPost } from "../services/api";

export default function AdminPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState("analytics");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Analytics
  const [analytics, setAnalytics] = useState(null);
  const [aiInsight, setAiInsight] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Doctors
  const [doctors, setDoctors] = useState([]);
  const [newDoc, setNewDoc] = useState({
    name: "",
    specialization: "",
    consultationFee: 500,
    experience: "5 yrs",
  });

  // Patients
  const [patientsData, setPatientsData] = useState({ items: [], page: 1, totalPages: 1 });
  const [patientSearch, setPatientSearch] = useState("");

  // Appointments
  const [apptsData, setApptsData] = useState({ items: [], page: 1, totalPages: 1 });
  const [apptFilter, setApptFilter] = useState({ status: "All", search: "" });

  // Security Events
  const [securityData, setSecurityData] = useState({ items: [], page: 1, totalPages: 1, summary: [] });
  const [secFilter, setSecFilter] = useState({ severity: "All", search: "" });
  const [secAiInsight, setSecAiInsight] = useState("");

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate("/", { replace: true });
  }, [logout, navigate]);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [aRes, dRes] = await Promise.all([
        apiGet("/admin/analytics", { token }),
        apiGet("/admin/doctors", { token }),
      ]);
      setAnalytics(aRes?.data || null);
      setDoctors(dRes?.data || []);
    } catch (err) {
      if (err?.status === 401) return handleUnauthorized();
      setError(err?.message || "Failed to load admin data.");
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  const loadPatients = useCallback(
    async (page = 1) => {
      try {
        const res = await apiGet(
          `/admin/patients?page=${page}&search=${encodeURIComponent(patientSearch)}`,
          { token }
        );
        setPatientsData(res?.data || { items: [], page: 1, totalPages: 1 });
      } catch (err) {
        if (err?.status === 401) handleUnauthorized();
      }
    },
    [token, patientSearch, handleUnauthorized]
  );

  const loadAppointments = useCallback(
    async (page = 1) => {
      try {
        const res = await apiGet(
          `/admin/appointments?page=${page}&status=${apptFilter.status}&search=${encodeURIComponent(
            apptFilter.search
          )}`,
          { token }
        );
        setApptsData(res?.data || { items: [], page: 1, totalPages: 1 });
      } catch (err) {
        if (err?.status === 401) handleUnauthorized();
      }
    },
    [token, apptFilter, handleUnauthorized]
  );

  const loadSecurityEvents = useCallback(
    async (page = 1) => {
      try {
        const res = await apiGet(
          `/admin/security-events?page=${page}&severity=${secFilter.severity}&search=${encodeURIComponent(
            secFilter.search
          )}`,
          { token }
        );
        setSecurityData(res?.data || { items: [], page: 1, totalPages: 1, summary: [] });
      } catch (err) {
        if (err?.status === 401) handleUnauthorized();
      }
    },
    [token, secFilter, handleUnauthorized]
  );

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (tab === "patients") loadPatients(1);
    if (tab === "appointments") loadAppointments(1);
    if (tab === "security") loadSecurityEvents(1);
  }, [tab, loadPatients, loadAppointments, loadSecurityEvents]);

  async function handleAddDoctor(e) {
    e.preventDefault();
    if (!newDoc.name.trim() || !newDoc.specialization.trim()) return;
    try {
      await apiPost("/admin/doctors", newDoc, { token });
      setNewDoc({ name: "", specialization: "", consultationFee: 500, experience: "5 yrs" });
      loadAnalytics();
    } catch (err) {
      setError(err?.message || "Failed to add doctor.");
    }
  }

  async function handleToggleDoctor(doc) {
    try {
      await apiPatch(
        `/admin/doctors/${doc._id}`,
        { isAvailable: !doc.isAvailable },
        { token }
      );
      loadAnalytics();
    } catch (err) {
      setError(err?.message || "Failed to update doctor.");
    }
  }

  async function handleTogglePatient(patient) {
    try {
      await apiPatch(
        `/admin/patients/${patient._id}/status`,
        { isActive: !patient.isActive },
        { token }
      );
      loadPatients(patientsData.page);
    } catch (err) {
      setError(err?.message || "Failed to update patient status.");
    }
  }

  async function handleExportCsv() {
    const apiBase = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
    const res = await fetch(`${apiBase}/admin/export/csv`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "medislot-appointments-report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleAskAi(mode) {
    setAiLoading(true);
    try {
      const aggregateData =
        mode === "security"
          ? { summary: securityData.summary, totalEvents: securityData.total }
          : analytics || {};
      const res = await apiPost(
        "/ai/admin-insights",
        { mode, aggregateData },
        { token }
      );
      const text = res?.data?.insight || "AI assistant is currently unavailable.";
      if (mode === "security") setSecAiInsight(text);
      else setAiInsight(text);
    } catch {
      if (mode === "security") setSecAiInsight("AI assistant is currently unavailable.");
      else setAiInsight("AI assistant is currently unavailable.");
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <main className="page-container container">
      <div className="page-header page-header-flex">
        <div>
          <h1 className="page-title">Admin Control Center</h1>
          <p className="page-subtitle">
            Manage specialists, patient accounts, appointment oversight, analytics, and security events.
          </p>
        </div>

        <div className="header-actions-group">
          <button type="button" className="btn-secondary" onClick={handleExportCsv}>
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn-primary" onClick={loadAnalytics}>
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="form-error-banner" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {/* Admin Tabs */}
      <div className="admin-tabs" role="tablist">
        {[
          { key: "analytics", label: "Analytics", Icon: BarChart3 },
          { key: "doctors", label: "Doctors", Icon: Stethoscope },
          { key: "patients", label: "Patients", Icon: Users },
          { key: "appointments", label: "Appointments", Icon: Calendar },
          { key: "security", label: "Security", Icon: ShieldAlert },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`admin-tab-btn ${tab === key ? "admin-tab-active" : ""}`}
            onClick={() => setTab(key)}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loading && tab === "analytics" && (
        <div className="suspense-fallback-card">
          <Loader2 size={24} className="spin suspense-spinner" />
          <p className="suspense-text">Loading admin dashboard…</p>
        </div>
      )}

      {/* 1. Analytics Tab */}
      {!loading && tab === "analytics" && analytics && (
        <div className="admin-section-stack">
          <section className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon stat-icon-navy"><Calendar size={20} /></div>
              <div>
                <div className="stat-value">{analytics.totalAppointments}</div>
                <div className="stat-label">Total Appointments</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon stat-icon-green"><Activity size={20} /></div>
              <div>
                <div className="stat-value">{analytics.completionRate}%</div>
                <div className="stat-label">Completion Rate</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon stat-icon-grey"><AlertCircle size={20} /></div>
              <div>
                <div className="stat-value">{analytics.cancellationRate}%</div>
                <div className="stat-label">Cancellation Rate</div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon stat-icon-teal"><BarChart3 size={20} /></div>
              <div>
                <div className="stat-value">₹{analytics.bookedConsultationValue}</div>
                <div className="stat-label">Booked Value (Non-Cancelled)</div>
              </div>
            </div>
          </section>

          <section className="section-card">
            <div className="section-header-row">
              <h2 className="section-heading">AI Analytics Insights (Advisory)</h2>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => handleAskAi("analytics")}
                disabled={aiLoading}
              >
                <Bot size={15} />
                <span>{aiLoading ? "Analyzing…" : "Generate AI Insights"}</span>
              </button>
            </div>
            {aiInsight ? (
              <p className="ai-insight-text">{aiInsight}</p>
            ) : (
              <p className="placeholder-desc">
                Click Generate AI Insights to summarize de-identified booking &amp; specialization trends.
              </p>
            )}
          </section>

          <div className="doctor-panel-grid">
            <section className="section-card">
              <h2 className="section-heading">Specialization Demand</h2>
              <ul className="history-list">
                {analytics.specializationDemand.map((s) => (
                  <li key={s.specialization} className="history-item">
                    <span>{s.specialization}</span>
                    <strong>{s.count} bookings</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section className="section-card">
              <h2 className="section-heading">Doctor Utilization</h2>
              <ul className="history-list">
                {analytics.doctorUtilization.map((d) => (
                  <li key={d.doctorName} className="history-item">
                    <span>{d.doctorName}</span>
                    <strong>{d.total} total · {d.completed} completed</strong>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* 2. Doctors Tab */}
      {tab === "doctors" && (
        <div className="admin-section-stack">
          <section className="section-card">
            <h2 className="section-heading">Add New Specialist</h2>
            <form onSubmit={handleAddDoctor} className="discovery-bar">
              <input
                type="text"
                className="discovery-input"
                placeholder="Dr. Full Name"
                value={newDoc.name}
                onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
              />
              <input
                type="text"
                className="discovery-input"
                placeholder="Specialization"
                value={newDoc.specialization}
                onChange={(e) => setNewDoc({ ...newDoc, specialization: e.target.value })}
              />
              <input
                type="number"
                className="discovery-input"
                min={100}
                max={5000}
                value={newDoc.consultationFee}
                onChange={(e) => setNewDoc({ ...newDoc, consultationFee: Number(e.target.value) })}
              />
              <button type="submit" className="btn-primary btn-sm">
                <Plus size={15} />
                <span>Add Doctor</span>
              </button>
            </form>
          </section>

          <section className="section-card">
            <h2 className="section-heading">Manage Specialists</h2>
            <div className="history-list">
              {doctors.map((d) => (
                <div key={d._id} className="history-item">
                  <div>
                    <strong>{d.name}</strong> · {d.specialization} · ₹{d.consultationFee}
                  </div>
                  <button
                    type="button"
                    className={d.isAvailable ? "btn-outline-sm" : "btn-secondary btn-sm"}
                    onClick={() => handleToggleDoctor(d)}
                  >
                    {d.isAvailable ? "Available (Deactivate)" : "Unavailable (Activate)"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* 3. Patients Tab */}
      {tab === "patients" && (
        <section className="section-card">
          <div className="section-header-row">
            <h2 className="section-heading">Patient Accounts</h2>
            <div className="discovery-bar">
              <input
                type="text"
                className="discovery-input"
                placeholder="Search name or email…"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
              />
              <button type="button" className="btn-outline-sm" onClick={() => loadPatients(1)}>
                Search
              </button>
            </div>
          </div>

          <div className="history-list">
            {patientsData.items.map((p) => (
              <div key={p._id} className="history-item">
                <div>
                  <strong>{p.name}</strong> ({p.email}) · {p.phone || "No phone"}
                </div>
                <button
                  type="button"
                  className={p.isActive !== false ? "btn-outline-sm" : "btn-secondary btn-sm"}
                  onClick={() => handleTogglePatient(p)}
                >
                  {p.isActive !== false ? "Active (Deactivate)" : "Inactive (Activate)"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Appointments Tab */}
      {tab === "appointments" && (
        <section className="section-card">
          <div className="section-header-row">
            <h2 className="section-heading">Appointment Oversight</h2>
            <div className="discovery-bar">
              <input
                type="text"
                className="discovery-input"
                placeholder="Search MS…"
                value={apptFilter.search}
                onChange={(e) => setApptFilter({ ...apptFilter, search: e.target.value })}
              />
              <select
                className="filter-select"
                value={apptFilter.status}
                onChange={(e) => setApptFilter({ ...apptFilter, status: e.target.value })}
              >
                <option value="All">All Statuses</option>
                <option value="booked">Booked</option>
                <option value="checked-in">Checked In</option>
                <option value="in-consultation">In Consultation</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <button type="button" className="btn-outline-sm" onClick={() => loadAppointments(1)}>
                Apply
              </button>
            </div>
          </div>

          <div className="history-list">
            {apptsData.items.map((a) => (
              <div key={a._id} className="history-item">
                <div>
                  <strong>#{a.appointmentNo}</strong> · {a.patientId?.name || "Patient"} →{" "}
                  {a.doctorId?.name || "Doctor"} · {String(a.date).slice(0, 10)} {a.timeSlot} ·{" "}
                  <span className="history-status">{a.status}</span>
                </div>
                {a.status === "booked" && (
                  <button
                    type="button"
                    className="btn-cancel-appointment"
                    onClick={async () => {
                      await apiPatch(`/admin/appointments/${a._id}/cancel`, undefined, { token });
                      loadAppointments(apptsData.page);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Security Monitoring Tab */}
      {tab === "security" && (
        <div className="admin-section-stack">
          <section className="section-card">
            <div className="section-header-row">
              <h2 className="section-heading">AI Security Insights (Advisory)</h2>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => handleAskAi("security")}
                disabled={aiLoading}
              >
                <Bot size={15} />
                <span>{aiLoading ? "Analyzing…" : "Analyze Security Trends"}</span>
              </button>
            </div>
            {secAiInsight ? (
              <p className="ai-insight-text">{secAiInsight}</p>
            ) : (
              <p className="placeholder-desc">
                Summarizes de-identified security event counts without sending tokens, IPs, or patient data.
              </p>
            )}
          </section>

          <section className="section-card">
            <div className="section-header-row">
              <h2 className="section-heading">Security Audit Events ({securityData.total || 0})</h2>
              <div className="discovery-bar">
                <select
                  className="filter-select"
                  value={secFilter.severity}
                  onChange={(e) => setSecFilter({ ...secFilter, severity: e.target.value })}
                >
                  <option value="All">All Severities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
                <button type="button" className="btn-outline-sm" onClick={() => loadSecurityEvents(1)}>
                  Filter
                </button>
              </div>
            </div>

            <div className="history-list">
              {securityData.items.map((ev) => (
                <div key={ev._id} className="history-item">
                  <div>
                    <strong>[{ev.severity.toUpperCase()}] {ev.eventType}</strong> — {ev.message}
                  </div>
                  <span className="history-time">
                    {new Date(ev.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
