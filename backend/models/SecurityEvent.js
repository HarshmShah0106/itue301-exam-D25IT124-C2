const mongoose = require("mongoose");

const securityEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    emailAttempted: {
      type: String,
      trim: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: [
        "LOGIN_SUCCESS",
        "LOGIN_FAILED",
        "MFA_FAILED",
        "MFA_ENABLED",
        "MFA_DISABLED",
        "SESSION_REVOKED",
        "INVALID_JWT",
        "FORBIDDEN_ACCESS",
        "RATE_LIMIT",
        "SUSPICIOUS_ACTIVITY",
        "ADMIN_USER_UPDATE",
        "ADMIN_EXPORT",
      ],
      index: true,
    },
    severity: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "low",
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    userAgent: {
      type: String,
      trim: true,
    },
    ipMasked: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
    collection: "SecurityEvent",
  }
);

module.exports = mongoose.model("SecurityEvent", securityEventSchema);
