import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  Stethoscope,
  Video,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiGet, apiPost } from "../services/api";

const DEFAULT_TIME_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
];

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return "Not selected";
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(String(isoDate));
  if (!match) return String(isoDate);
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  // Doctors API states
  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState("");
  const [retryDoctors, setRetryDoctors] = useState(0);

  // Doctor discovery filters
  const [searchQuery, setSearchQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("All");
  const [maxFeeFilter, setMaxFeeFilter] = useState("All");
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  // Controlled booking form states
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [visitType, setVisitType] = useState("in-person");

  // Live slot availability states
  const [slotStates, setSlotStates] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState("");

  // Submission, conflict & confirmation states
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [conflictSlot, setConflictSlot] = useState("");
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate("/", { replace: true });
  }, [logout, navigate]);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    async function loadDoctors() {
      setDoctorsLoading(true);
      setDoctorsError("");
      try {
        const result = await apiGet("/doctors", {
          token,
          signal: controller.signal,
        });
        if (isMounted) {
          setDoctors(Array.isArray(result?.data) ? result.data : []);
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (!isMounted) return;
        if (err?.status === 401) {
          handleUnauthorized();
          return;
        }
        setDoctorsError(
          err?.message || "Unable to load doctors. Please try again."
        );
      } finally {
        if (isMounted) {
          setDoctorsLoading(false);
        }
      }
    }

    loadDoctors();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [token, retryDoctors, handleUnauthorized]);

  // Fetch live slot availability when both doctor & date are selected
  useEffect(() => {
    if (!selectedDoctorId || !appointmentDate) {
      setSlotStates([]);
      setSlotsError("");
      return;
    }

    const controller = new AbortController();
    let isMounted = true;

    async function loadSlots() {
      setSlotsLoading(true);
      setSlotsError("");
      try {
        const result = await apiGet(
          `/doctors/${selectedDoctorId}/slots?date=${appointmentDate}`,
          { token, signal: controller.signal }
        );
        if (isMounted) {
          const fetchedSlots = result?.data?.slots || [];
          setSlotStates(fetchedSlots);
          // Clear selected slot if it is no longer available
          const current = fetchedSlots.find((s) => s.timeSlot === timeSlot);
          if (current && !current.isAvailable) {
            setTimeSlot("");
          }
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        if (isMounted) {
          setSlotsError(err?.message || "Unable to load slot availability.");
        }
      } finally {
        if (isMounted) {
          setSlotsLoading(false);
        }
      }
    }

    loadSlots();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [selectedDoctorId, appointmentDate, token]);

  const todayISO = getTodayISO();
  const selectedDoctor =
    doctors.find((doc) => doc._id === selectedDoctorId) || null;

  // Derived filtered doctors
  const specializations = [
    "All",
    ...Array.from(new Set(doctors.map((d) => d.specialization).filter(Boolean))),
  ];

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSearch = doc.name
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    const matchesSpec =
      specFilter === "All" || doc.specialization === specFilter;
    const matchesFee =
      maxFeeFilter === "All" || doc.consultationFee <= Number(maxFeeFilter);
    const matchesAvail = !onlyAvailable || doc.isAvailable;
    return matchesSearch && matchesSpec && matchesFee && matchesAvail;
  });

  // Derived state: calculate payable fee during rendering without separate state
  const payableFee = selectedDoctor
    ? Math.round(
        selectedDoctor.consultationFee * (visitType === "video" ? 0.8 : 1)
      )
    : 0;

  const videoDiscount =
    selectedDoctor && visitType === "video"
      ? selectedDoctor.consultationFee - payableFee
      : 0;

  const isFormComplete = Boolean(
    selectedDoctor && appointmentDate && timeSlot && visitType
  );

  // 4-step progress stepper state derived from controlled form inputs
  const step1Done = Boolean(selectedDoctor);
  const step2Done = Boolean(appointmentDate && timeSlot);
  const step3Done = Boolean(step1Done && step2Done && visitType);
  const currentStep = !step1Done ? 1 : !step2Done ? 2 : 4;

  const bookingSteps = [
    { num: 1, label: "Select Doctor", done: step1Done, targetId: "step-doctor" },
    {
      num: 2,
      label: "Choose Date and Time",
      done: step2Done,
      targetId: "step-schedule",
    },
    {
      num: 3,
      label: "Select Consultation Type",
      done: step3Done,
      targetId: "step-visit",
    },
    {
      num: 4,
      label: "Review and Confirm",
      done: Boolean(confirmedBooking),
      targetId: "step-review",
    },
  ];

  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleConfirmBooking(event) {
    event.preventDefault();
    if (!isFormComplete || submitting) return;

    setSubmitting(true);
    setSubmitError("");
    setConflictSlot("");

    try {
      const result = await apiPost(
        "/appointments",
        {
          doctorId: selectedDoctor._id,
          date: appointmentDate,
          timeSlot,
          visitType,
        },
        { token }
      );

      setConfirmedBooking(result?.data || null);
    } catch (err) {
      if (err?.status === 401) {
        handleUnauthorized();
        return;
      }

      if (err?.status === 409) {
        setConflictSlot(timeSlot);
        setSubmitError(
          err.message ||
            "This time slot is already booked. Please choose another."
        );
      } else {
        setSubmitError(
          err?.message || "Failed to book appointment. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleBookAnother() {
    setConfirmedBooking(null);
    setTimeSlot("");
    setConflictSlot("");
    setSubmitError("");
  }

  const displayedSlots =
    slotStates.length > 0
      ? slotStates
      : DEFAULT_TIME_SLOTS.map((slot) => ({
          timeSlot: slot,
          isAvailable: true,
          availabilityReason: null,
        }));

  return (
    <main className="page-container container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Book an Appointment</h1>
          <p className="page-subtitle">
            Select an available specialist, choose your preferred date and time
            slot, and pick your consultation mode.
          </p>
        </div>
      </div>

      {/* 4-Step Visual Booking Progress Stepper */}
      <nav className="booking-stepper" aria-label="Booking progress">
        {bookingSteps.map((step) => {
          const isCurrent = !step.done && currentStep === step.num;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => scrollToSection(step.targetId)}
              className={`stepper-item ${
                step.done
                  ? "stepper-done"
                  : isCurrent
                  ? "stepper-current"
                  : "stepper-pending"
              }`}
            >
              <span className="stepper-badge">
                {step.done ? <CheckCircle2 size={15} /> : step.num}
              </span>
              <span className="stepper-label">
                Step {step.num}: {step.label}
              </span>
            </button>
          );
        })}
      </nav>

      {submitError && (
        <div className="form-error-banner" role="alert">
          <AlertCircle size={18} />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleConfirmBooking} className="booking-layout">
        {/* Left column: form controls */}
        <div className="booking-form-column">
          {/* 1. Doctor Selection & Discovery */}
          <section id="step-doctor" className="section-card">
            <div className="section-header-row">
              <h2 className="section-heading">1. Choose a Specialist</h2>
              <button
                type="button"
                className="btn-outline-sm"
                onClick={() => setRetryDoctors((c) => c + 1)}
                disabled={doctorsLoading}
              >
                <RefreshCw
                  size={14}
                  className={doctorsLoading ? "spin" : ""}
                />
                <span>Refresh Doctors</span>
              </button>
            </div>

            {/* Compact Doctor Discovery Filters */}
            {!doctorsLoading && !doctorsError && doctors.length > 0 && (
              <div className="discovery-bar">
                <div className="discovery-search">
                  <Search size={15} className="discovery-search-icon" />
                  <input
                    type="text"
                    className="discovery-input"
                    placeholder="Search doctor name…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search doctors by name"
                  />
                </div>

                <select
                  className="filter-select"
                  value={specFilter}
                  onChange={(e) => setSpecFilter(e.target.value)}
                  aria-label="Filter by specialization"
                >
                  {specializations.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec === "All" ? "All Specializations" : spec}
                    </option>
                  ))}
                </select>

                <select
                  className="filter-select"
                  value={maxFeeFilter}
                  onChange={(e) => setMaxFeeFilter(e.target.value)}
                  aria-label="Filter by max consultation fee"
                >
                  <option value="All">Any Fee</option>
                  <option value="500">Up to ₹500</option>
                  <option value="800">Up to ₹800</option>
                  <option value="1000">Up to ₹1000</option>
                </select>

                <label className="discovery-checkbox">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                  />
                  <span>Available only</span>
                </label>
              </div>
            )}

            {doctorsLoading && (
              <div className="doctor-select-grid">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="doctor-option-card skeleton-card">
                    <div className="skeleton-line skeleton-line-md" />
                    <div className="skeleton-line skeleton-line-lg" />
                    <div className="skeleton-line skeleton-line-sm" />
                  </div>
                ))}
              </div>
            )}

            {!doctorsLoading && doctorsError && (
              <div className="inline-error-box" role="alert">
                <div className="inline-error-msg">
                  <AlertCircle size={18} />
                  <span>{doctorsError}</span>
                </div>
                <button
                  type="button"
                  className="btn-outline-sm"
                  onClick={() => setRetryDoctors((c) => c + 1)}
                >
                  <RefreshCw size={14} />
                  <span>Retry</span>
                </button>
              </div>
            )}

            {!doctorsLoading && !doctorsError && filteredDoctors.length === 0 && (
              <p className="summary-helper-text">
                No doctors match your current discovery filters.
              </p>
            )}

            {!doctorsLoading && !doctorsError && filteredDoctors.length > 0 && (
              <div className="doctor-select-grid">
                {filteredDoctors.map((doctor) => {
                  const isSelected = doctor._id === selectedDoctorId;
                  const unavailable = !doctor.isAvailable;

                  return (
                    <button
                      key={doctor._id}
                      type="button"
                      disabled={unavailable}
                      className={`doctor-option-card ${
                        isSelected ? "doctor-option-selected" : ""
                      } ${unavailable ? "doctor-option-unavailable" : ""}`}
                      onClick={() => {
                        if (unavailable) return;
                        setSelectedDoctorId(doctor._id);
                        setSubmitError("");
                        setConflictSlot("");
                      }}
                      aria-pressed={isSelected}
                    >
                      <div className="doctor-option-top">
                        <span className="doctor-option-icon">
                          <Stethoscope size={18} />
                        </span>
                        <span className="doctor-option-fee">
                          ₹{doctor.consultationFee}
                        </span>
                      </div>
                      <div className="doctor-option-name">{doctor.name}</div>
                      <div className="doctor-option-spec">
                        {doctor.specialization}
                        {doctor.experience ? ` · ${doctor.experience}` : ""}
                      </div>
                      <div className="doctor-option-days">
                        {unavailable ? (
                          <div className="doctor-availability-row">
                            <span className="unavailable-pill">Unavailable</span>
                            <span className="unavailable-note">
                              Currently unavailable
                            </span>
                          </div>
                        ) : (
                          <div className="doctor-availability-row">
                            <span className="available-pill">Available</span>
                            {Array.isArray(doctor.availability) &&
                              doctor.availability.length > 0 && (
                                <span>{doctor.availability.join(", ")}</span>
                              )}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Compact Doctor Profile Preview */}
            {selectedDoctor && (
              <div className="doctor-preview-banner">
                <strong>{selectedDoctor.name}</strong> ·{" "}
                {selectedDoctor.specialization}
                {selectedDoctor.experience
                  ? ` · ${selectedDoctor.experience} experience`
                  : ""}
                {" · "}Clinic fee ₹{selectedDoctor.consultationFee} (Video: ₹
                {Math.round(selectedDoctor.consultationFee * 0.8)})
              </div>
            )}
          </section>

          {/* 2. Date & Live Time Slot Availability */}
          <section id="step-schedule" className="section-card">
            <h2 className="section-heading">2. Select Date &amp; Time Slot</h2>

            <div className="form-group">
              <label htmlFor="appointment-date" className="form-label">
                Appointment Date
              </label>
              <div className="input-with-icon">
                <Calendar size={17} className="input-icon" />
                <input
                  id="appointment-date"
                  type="date"
                  className="form-input"
                  min={todayISO}
                  value={appointmentDate}
                  onChange={(e) => {
                    setAppointmentDate(e.target.value);
                    setSubmitError("");
                    setConflictSlot("");
                  }}
                />
              </div>
            </div>

            <div className="form-group">
              <div className="slot-header-row">
                <span className="form-label">Available Time Slots</span>
                {slotsLoading && (
                  <span className="slot-loading-inline">
                    <Loader2 size={14} className="spin" /> Checking live
                    availability…
                  </span>
                )}
              </div>

              {slotsError && (
                <div className="form-error-banner" role="alert">
                  <AlertCircle size={16} />
                  <span>{slotsError}</span>
                </div>
              )}

              <div className="time-slot-grid">
                {displayedSlots.map((slot) => {
                  const isSelected = timeSlot === slot.timeSlot;
                  const isConflict = conflictSlot === slot.timeSlot;
                  const disabled = !slot.isAvailable;

                  return (
                    <button
                      key={slot.timeSlot}
                      type="button"
                      disabled={disabled}
                      title={
                        slot.availabilityReason
                          ? `${slot.timeSlot} (${slot.availabilityReason})`
                          : `${slot.timeSlot} (Available)`
                      }
                      className={`time-slot-btn ${
                        isSelected ? "time-slot-selected" : ""
                      } ${isConflict ? "time-slot-conflict" : ""} ${
                        disabled
                          ? `time-slot-disabled slot-reason-${(
                              slot.availabilityReason || "unavailable"
                            ).toLowerCase()}`
                          : ""
                      }`}
                      onClick={() => {
                        if (disabled) return;
                        setTimeSlot(slot.timeSlot);
                        setSubmitError("");
                        setConflictSlot("");
                      }}
                      aria-pressed={isSelected}
                    >
                      <Clock size={14} />
                      <span>{slot.timeSlot}</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact slot legend */}
              <div className="slot-legend" aria-label="Time slot legend">
                <span className="slot-legend-item">
                  <span className="legend-swatch swatch-available" /> Available
                </span>
                <span className="slot-legend-item">
                  <span className="legend-swatch swatch-selected" /> Selected
                </span>
                <span className="slot-legend-item">
                  <span className="legend-swatch swatch-booked" /> Booked
                </span>
                <span className="slot-legend-item">
                  <span className="legend-swatch swatch-expired" /> Expired
                </span>
              </div>
            </div>
          </section>

          {/* 3. Visit Type */}
          <section id="step-visit" className="section-card">
            <h2 className="section-heading">3. Consultation Type</h2>
            <div className="visit-type-grid">
              <button
                type="button"
                className={`visit-type-card ${
                  visitType === "in-person" ? "visit-type-selected" : ""
                }`}
                onClick={() => {
                  setVisitType("in-person");
                  setSubmitError("");
                }}
                aria-pressed={visitType === "in-person"}
              >
                <div className="visit-type-header">
                  <span className="visit-type-icon">
                    <Building2 size={20} />
                  </span>
                  <span className="visit-price-tag">Standard Fee</span>
                </div>
                <div className="visit-type-title">In-Person Clinic</div>
                <p className="visit-type-desc">
                  Visit the clinic for a face-to-face physical consultation.
                </p>
              </button>

              <button
                type="button"
                className={`visit-type-card ${
                  visitType === "video" ? "visit-type-selected" : ""
                }`}
                onClick={() => {
                  setVisitType("video");
                  setSubmitError("");
                }}
                aria-pressed={visitType === "video"}
              >
                <div className="visit-type-header">
                  <span className="visit-type-icon visit-type-icon-teal">
                    <Video size={20} />
                  </span>
                  <span className="visit-discount-tag">20% OFF</span>
                </div>
                <div className="visit-type-title">Video Consultation</div>
                <p className="visit-type-desc">
                  Connect online via secure video call from home.
                </p>
              </button>
            </div>
          </section>
        </div>

        {/* Right column: live appointment summary */}
        <aside id="step-review" className="booking-summary-column">
          <div className="summary-card">
            <h2 className="summary-title">Appointment Summary</h2>

            <div className="summary-rows">
              <div className="summary-row">
                <span className="summary-label">Doctor</span>
                <span className="summary-value">
                  {selectedDoctor ? selectedDoctor.name : "Not selected"}
                </span>
              </div>

              {selectedDoctor && (
                <div className="summary-row">
                  <span className="summary-label">Specialization</span>
                  <span className="summary-value">
                    {selectedDoctor.specialization}
                  </span>
                </div>
              )}

              <div className="summary-row">
                <span className="summary-label">Date</span>
                <span className="summary-value">
                  {formatDisplayDate(appointmentDate)}
                </span>
              </div>

              <div className="summary-row">
                <span className="summary-label">Time Slot</span>
                <span className="summary-value">
                  {timeSlot || "Not selected"}
                </span>
              </div>

              <div className="summary-row">
                <span className="summary-label">Consultation Type</span>
                <span className="summary-value">
                  {visitType === "video"
                    ? "Video Consultation"
                    : "In-Person Clinic"}
                </span>
              </div>
            </div>

            <div className="summary-divider" />

            <div className="summary-rows">
              <div className="summary-row">
                <span className="summary-label">Original Consultation Fee</span>
                <span className="summary-value">
                  ₹{selectedDoctor ? selectedDoctor.consultationFee : 0}
                </span>
              </div>

              {visitType === "video" && selectedDoctor && (
                <div className="summary-row summary-discount-row">
                  <span className="summary-label">
                    Video Consultation Discount (20%)
                  </span>
                  <span className="summary-value">-₹{videoDiscount}</span>
                </div>
              )}
            </div>

            <div className="payable-fee-box">
              <span>Payable fee: ₹{payableFee}</span>
            </div>

            <button
              type="submit"
              className="btn-primary btn-full"
              disabled={!isFormComplete || submitting}
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Booking Appointment…</span>
                </>
              ) : (
                <span>Confirm Appointment</span>
              )}
            </button>

            {!isFormComplete && (
              <p className="summary-helper-text">
                Select a doctor, date, and time slot to confirm your booking.
              </p>
            )}
          </div>
        </aside>
      </form>

      {/* Booking Confirmation Modal */}
      {confirmedBooking && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
        >
          <div className="modal-card">
            <div className="modal-header">
              <div className="modal-icon-success">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h2 id="booking-modal-title" className="modal-title">
                  Appointment Confirmed
                </h2>
                <p className="modal-subtitle">
                  Your consultation has been scheduled successfully.
                </p>
              </div>
            </div>

            <div className="modal-details-box">
              <div className="modal-detail-row">
                <span>Appointment No</span>
                <strong>#{confirmedBooking.appointmentNo}</strong>
              </div>
              <div className="modal-detail-row">
                <span>Doctor</span>
                <strong>
                  {confirmedBooking.doctorId?.name || selectedDoctor?.name}
                </strong>
              </div>
              <div className="modal-detail-row">
                <span>Date &amp; Time</span>
                <strong>
                  {formatDisplayDate(confirmedBooking.date)} at{" "}
                  {confirmedBooking.timeSlot}
                </strong>
              </div>
              <div className="modal-detail-row">
                <span>Visit Type</span>
                <strong>
                  {confirmedBooking.visitType === "video"
                    ? "Video Consultation"
                    : "In-Person Clinic"}
                </strong>
              </div>
              <div className="modal-detail-row">
                <span>Confirmed Fee</span>
                <strong>₹{confirmedBooking.fee}</strong>
              </div>
              <div className="modal-detail-row">
                <span>Reminder</span>
                <strong>Simulated reminder queued asynchronously</strong>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleBookAnother}
              >
                Book Another Appointment
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate("/my-appointments")}
              >
                View My Appointments
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
