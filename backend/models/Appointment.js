const mongoose = require("mongoose");
const {
  ALLOWED_SLOTS,
  ALLOWED_STATUSES,
  ALLOWED_VISIT_TYPES,
} = require("../constants/appointmentConstants");

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ALLOWED_STATUSES,
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    timeSlot: {
      type: String,
      enum: ALLOWED_SLOTS,
      required: true,
    },
    visitType: {
      type: String,
      enum: ALLOWED_VISIT_TYPES,
      default: "in-person",
    },
    fee: {
      type: Number,
      min: 0,
      required: true,
    },
    status: {
      type: String,
      enum: ALLOWED_STATUSES,
      default: "booked",
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
    rescheduleHistory: {
      type: [
        new mongoose.Schema(
          {
            previousDate: { type: Date, required: true },
            previousTimeSlot: { type: String, required: true },
            newDate: { type: Date, required: true },
            newTimeSlot: { type: String, required: true },
            rescheduledAt: { type: Date, required: true },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    qrTokenHash: {
      type: String,
      select: false,
    },
    qrTokenExpiresAt: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    collection: "Appointment",
  }
);

// Index 1: Slot-clash lookup optimization (not unique, since cancelled slots can be rebooked)
appointmentSchema.index({ doctorId: 1, date: 1, timeSlot: 1 });

// Index 2: Patient appointment history sorted newest first
appointmentSchema.index({ patientId: 1, date: -1 });

module.exports = mongoose.model("Appointment", appointmentSchema);
