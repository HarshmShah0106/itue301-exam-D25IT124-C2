const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    specialization: {
      type: String,
      required: true,
      trim: true,
    },
    consultationFee: {
      type: Number,
      required: true,
      min: 0,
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
  },
  {
    timestamps: true,
    collection: "Doctor",
  }
);

module.exports = mongoose.model("Doctor", doctorSchema);
