const SecurityEvent = require("../models/SecurityEvent");
const { maskIp } = require("./cryptoUtils");

async function recordSecurityEvent({
  userId,
  emailAttempted,
  eventType,
  severity = "low",
  message,
  req,
}) {
  try {
    await SecurityEvent.create({
      ...(userId ? { userId } : {}),
      ...(emailAttempted ? { emailAttempted } : {}),
      eventType,
      severity,
      message,
      userAgent: req?.headers?.["user-agent"]?.slice(0, 200) || "Unknown",
      ipMasked: maskIp(req?.ip || req?.socket?.remoteAddress),
    });
  } catch (err) {
    console.error("[SecurityEventError]", err.message);
  }
}

module.exports = { recordSecurityEvent };
