const mongoose = require("mongoose");

const ALLOWED_SLOTS = [
  "09:00",
  "09:30",
  "10:00",
  "10:30",
  "11:00",
  "11:30",
  "12:00",
  "12:30",
];

const ALLOWED_VISIT_TYPES = ["in-person", "video"];

function isRealCalendarDate(dateStr) {
  if (typeof dateStr !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Verify no silent calendar rollover (e.g. 2026-02-30 -> March 2)
  const check = new Date(year, month - 1, day);
  return (
    check.getFullYear() === year &&
    check.getMonth() === month - 1 &&
    check.getDate() === day
  );
}

function getClinicTodayString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function validateAppointment(req, res, next) {
  const { doctorId, date, timeSlot, visitType } = req.body || {};

  // Strict 24-hex ObjectId check
  if (
    typeof doctorId !== "string" ||
    !/^[a-fA-F0-9]{24}$/.test(doctorId) ||
    !mongoose.isValidObjectId(doctorId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid doctorId",
    });
  }

  if (!date || !isRealCalendarDate(date)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment date",
    });
  }

  const clinicToday = getClinicTodayString();
  if (date.trim() < clinicToday) {
    return res.status(400).json({
      success: false,
      message: "Appointment date cannot be in the past",
    });
  }

  if (!ALLOWED_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: "Invalid time slot",
    });
  }

  if (!ALLOWED_VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: "Invalid visit type",
    });
  }

  return next();
}

module.exports = validateAppointment;
