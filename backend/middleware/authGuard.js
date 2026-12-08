const jwt = require("jsonwebtoken");
const Session = require("../models/Session");
const { recordSecurityEvent } = require("../utils/securityLogger");

async function authGuard(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication token is missing or malformed.",
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication token is missing.",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (decoded.purpose === "mfa_challenge") {
      return res.status(401).json({
        success: false,
        message: "MFA verification required before accessing this resource.",
      });
    }

    if (decoded.jti) {
      const session = await Session.findOne(
        { jti: decoded.jti },
        "isRevoked"
      ).lean();
      if (!session || session.isRevoked) {
        return res.status(401).json({
          success: false,
          message: "Session has been revoked. Please sign in again.",
        });
      }
      // Update lastActiveAt asynchronously without blocking request
      Session.updateOne(
        { jti: decoded.jti },
        { $set: { lastActiveAt: new Date() } }
      ).catch(() => {});
    }

    req.user = {
      id: decoded.id,
      role: decoded.role,
      jti: decoded.jti || null,
    };

    return next();
  } catch (err) {
    recordSecurityEvent({
      eventType: "INVALID_JWT",
      severity: "medium",
      message: `JWT verification failed (${err.name}) on ${req.method} ${req.originalUrl}`,
      req,
    });

    const message =
      err.name === "TokenExpiredError"
        ? "Session expired. Please sign in again."
        : "Invalid authentication token.";

    return res.status(401).json({
      success: false,
      message,
    });
  }
}

module.exports = authGuard;
