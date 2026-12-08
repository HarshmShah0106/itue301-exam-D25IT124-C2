import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Stethoscope,
  Video,
} from "lucide-react";
import {
  MOCK_DOCTORS,
  TIME_SLOTS,
  getStoredAppointments,
  saveStoredAppointments,
} from "../data/mockData";

function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return "Not selected";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function BookAppointmentPage() {
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [visitType, setVisitType] = useState("in-person");
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const todayISO = getTodayISO();
  const selectedDoctor =
    MOCK_DOCTORS.find((doc) => doc.id === selectedDoctorId) || null;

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

  function handleConfirmBooking(event) {
    event.preventDefault();
    if (!isFormComplete) return;

    const existing = getStoredAppointments();
    const nextNumber = 1001 + existing.length;
    const newAppointment = {
      appointmentNo: `MS-${nextNumber}`,
      doctorName: selectedDoctor.name,
      specialization: selectedDoctor.specialization,
      date: appointmentDate,
      timeSlot,
      visitType,
      status: "booked",
      fee: payableFee,
    };

    saveStoredAppointments([newAppointment, ...existing]);
    setBookingSuccess(newAppointment);

    // Reset time slot so user doesn't accidentally double-book the exact same slot
    setTimeSlot("");
  }

  return (
    <main className="page-container container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Book an Appointment</h1>
          <p className="page-subtitle">
            Select a specialist, choose your preferred date and time slot, and
            pick your consultation mode.
          </p>
        </div>
      </div>

      {bookingSuccess && (
        <div className="success-banner" role="status">
          <div className="success-banner-content">
            <CheckCircle2 size={20} className="success-icon" />
            <div>
              <strong>
                Appointment #{bookingSuccess.appointmentNo} booked!
              </strong>{" "}
              <span>
                {bookingSuccess.doctorName} on{" "}
                {formatDisplayDate(bookingSuccess.date)} at{" "}
                {bookingSuccess.timeSlot} (₹{bookingSuccess.fee}).
              </span>
            </div>
          </div>
          <Link to="/my-appointments" className="btn-outline-sm">
            View My Appointments
          </Link>
        </div>
      )}

      <form onSubmit={handleConfirmBooking} className="booking-layout">
        {/* Left column: form controls */}
        <div className="booking-form-column">
          {/* 1. Doctor Selection */}
          <section className="section-card">
            <h2 className="section-heading">1. Choose a Specialist</h2>
            <div className="doctor-select-grid">
              {MOCK_DOCTORS.map((doctor) => {
                const isSelected = doctor.id === selectedDoctorId;
                return (
                  <button
                    key={doctor.id}
                    type="button"
                    className={`doctor-option-card ${
                      isSelected ? "doctor-option-selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedDoctorId(doctor.id);
                      setBookingSuccess(null);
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
                      {doctor.specialization} · {doctor.experience}
                    </div>
                    <div className="doctor-option-days">
                      Available: {doctor.availability.join(", ")}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Date & Time Slot */}
          <section className="section-card">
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
                    setBookingSuccess(null);
                  }}
                />
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">Available Time Slots</span>
              <div className="time-slot-grid">
                {TIME_SLOTS.map((slot) => {
                  const isSelected = timeSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`time-slot-btn ${
                        isSelected ? "time-slot-selected" : ""
                      }`}
                      onClick={() => {
                        setTimeSlot(slot);
                        setBookingSuccess(null);
                      }}
                      aria-pressed={isSelected}
                    >
                      <Clock size={14} />
                      <span>{slot}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Visit Type */}
          <section className="section-card">
            <h2 className="section-heading">3. Consultation Type</h2>
            <div className="visit-type-grid">
              <button
                type="button"
                className={`visit-type-card ${
                  visitType === "in-person" ? "visit-type-selected" : ""
                }`}
                onClick={() => {
                  setVisitType("in-person");
                  setBookingSuccess(null);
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
                  setBookingSuccess(null);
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
        <aside className="booking-summary-column">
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
              disabled={!isFormComplete}
            >
              Confirm Appointment
            </button>

            {!isFormComplete && (
              <p className="summary-helper-text">
                Select a doctor, date, and time slot to confirm your booking.
              </p>
            )}
          </div>
        </aside>
      </form>
    </main>
  );
}
