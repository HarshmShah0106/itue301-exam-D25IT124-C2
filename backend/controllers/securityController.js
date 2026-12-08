const crypto = require("node:crypto");
const { generateSecret, generateURI, verifySync } = require("otplib");
const QRCode = require("qrcode");
const SecurityEvent = require("../models/SecurityEvent");
const Session = require("../models/Session");
const User = require("../models/User");
const { decryptSecret, encryptSecret } = require("../utils/cryptoUtils");
const { verifyPassword } = require("../utils/passwordHash");
const { recordSecurityEvent } = require("../utils/securityLogger");
const { createAndEmitNotification } = require("./notificationController");

async function setupMfa(req, res, next) {
  try {
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Password reauthentication is required to set up MFA.",
      });
    }

    const user = await User.findById(req.user.id).select("+password");
    if (!user || !(await verifyPassword(String(password), user.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid password.",
      });
    }

    const secret = generateSecret();
    const otpauthUrl = generateURI({
      issuer: "MediSlot",
      label: user.email,
      secret,
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);

    // Store encrypted secret temporarily until verified in /enable
    user.mfaSecretEncrypted = encryptSecret(secret);
    await user.save();

    return res.status(200).json({
      success: true,
      data: {
        qrDataUrl,
        manualSecret: secret,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function enableMfa(req, res, next) {
  try {
    const { code } = req.body || {};
    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Verification code is required.",
      });
    }

    const user = await User.findById(req.user.id).select(
      "+mfaSecretEncrypted +lastAcceptedTotpStep"
    );
    if (!user || !user.mfaSecretEncrypted) {
      return res.status(400).json({
        success: false,
        message: "Please initiate MFA setup first.",
      });
    }

    const secret = decryptSecret(user.mfaSecretEncrypted);
    const result = verifySync({ token: String(code).trim(), secret });
    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid verification code.",
      });
    }

    // Generate 6 one-time recovery codes (returned once, stored as SHA-256 hashes)
    const recoveryCodes = Array.from({ length: 6 }, () =>
      crypto.randomBytes(4).toString("hex").toUpperCase()
    );
    const recoveryHashes = recoveryCodes.map((c) =>
      crypto.createHash("sha256").update(c).digest("hex")
    );

    user.mfaEnabled = true;
    user.mfaRecoveryCodeHashes = recoveryHashes;
    user.lastAcceptedTotpStep = result.timeStep;
    await user.save();

    await recordSecurityEvent({
      userId: user._id,
      emailAttempted: user.email,
      eventType: "MFA_ENABLED",
      severity: "low",
      message: "TOTP multi-factor authentication enabled.",
      req,
    });

    createAndEmitNotification({
      userId: user._id,
      type: "security",
      title: "MFA Enabled",
      message:
        "Two-factor authentication has been enabled on your MediSlot account.",
    });

    return res.status(200).json({
      success: true,
      message: "MFA enabled successfully.",
      data: {
        mfaEnabled: true,
        recoveryCodes,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function disableMfa(req, res, next) {
  try {
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Password reauthentication is required to disable MFA.",
      });
    }

    const user = await User.findById(req.user.id).select("+password");
    if (!user || !(await verifyPassword(String(password), user.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid password.",
      });
    }

    user.mfaEnabled = false;
    user.mfaSecretEncrypted = undefined;
    user.mfaRecoveryCodeHashes = [];
    await user.save();

    await recordSecurityEvent({
      userId: user._id,
      emailAttempted: user.email,
      eventType: "MFA_DISABLED",
      severity: "medium",
      message: "TOTP multi-factor authentication disabled.",
      req,
    });

    createAndEmitNotification({
      userId: user._id,
      type: "security",
      title: "MFA Disabled",
      message:
        "Two-factor authentication has been disabled on your MediSlot account.",
    });

    return res.status(200).json({
      success: true,
      message: "MFA disabled successfully.",
      data: { mfaEnabled: false },
    });
  } catch (err) {
    return next(err);
  }
}

async function getSessions(req, res, next) {
  try {
    const sessions = await Session.find(
      {
        userId: req.user.id,
        isRevoked: false,
        expiresAt: { $gt: new Date() },
      },
      "jti userAgent createdAt lastActiveAt expiresAt"
    )
      .sort({ lastActiveAt: -1 })
      .lean();

    const mapped = sessions.map((s) => ({
      ...s,
      isCurrent: s.jti === req.user.jti,
    }));

    return res.status(200).json({
      success: true,
      data: mapped,
    });
  } catch (err) {
    return next(err);
  }
}

async function revokeSession(req, res, next) {
  try {
    const { jti } = req.params;
    const updated = await Session.findOneAndUpdate(
      { jti, userId: req.user.id },
      { $set: { isRevoked: true } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Session not found.",
      });
    }

    await recordSecurityEvent({
      userId: req.user.id,
      eventType: "SESSION_REVOKED",
      severity: "low",
      message: "User revoked an active session.",
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Session revoked.",
    });
  } catch (err) {
    return next(err);
  }
}

async function revokeAllSessions(req, res, next) {
  try {
    const scope = req.query.scope === "all" ? "all" : "others";
    const filter =
      scope === "all"
        ? { userId: req.user.id, isRevoked: false }
        : {
            userId: req.user.id,
            isRevoked: false,
            ...(req.user.jti ? { jti: { $ne: req.user.jti } } : {}),
          };

    await Session.updateMany(filter, { $set: { isRevoked: true } });

    await recordSecurityEvent({
      userId: req.user.id,
      eventType: "SESSION_REVOKED",
      severity: "medium",
      message: `User revoked ${scope} active sessions.`,
      req,
    });

    return res.status(200).json({
      success: true,
      message: `Revoked ${scope} sessions successfully.`,
    });
  } catch (err) {
    return next(err);
  }
}

async function getLoginActivity(req, res, next) {
  try {
    const events = await SecurityEvent.find(
      {
        userId: req.user.id,
        eventType: {
          $in: [
            "LOGIN_SUCCESS",
            "LOGIN_FAILED",
            "MFA_FAILED",
            "MFA_ENABLED",
            "MFA_DISABLED",
            "SESSION_REVOKED",
          ],
        },
      },
      "eventType severity message userAgent createdAt"
    )
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      success: true,
      data: events,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  setupMfa,
  enableMfa,
  disableMfa,
  getSessions,
  revokeSession,
  revokeAllSessions,
  getLoginActivity,
};
