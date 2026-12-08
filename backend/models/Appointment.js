const mongoose = require("mongoose");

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
      required: true,
      trim: true,
    },
    visitType: {
      type: String,
      enum: ["in-person", "video"],
      required: true,
    },
    status: {
      type: String,
      enum: ["booked", "checked-in", "in-consultation", "completed", "cancelled"],
      default: "booked",
    },
    fee: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
    collection: "Appointment",
  }
);

module.exports = mongoose.model("Appointment", appointmentSchema);
