const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Doctor name is required"],
      trim: true,
    },
    specialization: {
      type: String,
      required: [true, "Specialization is required"],
      trim: true,
    },
    consultationFee: {
      type: Number,
      required: [true, "Consultation fee is required"],
      min: [100, "Minimum consultation fee is ₹100"],
      max: [5000, "Maximum consultation fee is ₹5000"],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    availability: {
      type: [String],
      default: [],
    },
    experience: {
      type: String,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
    collection: "Doctor",
  }
);

module.exports = mongoose.model("Doctor", doctorSchema);
