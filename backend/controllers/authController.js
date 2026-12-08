const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const { verifySync } = require("otplib");
const SecurityEvent = require("../models/SecurityEvent");
const Session = require("../models/Session");
const User = require("../models/User");
const { decryptSecret } = require("../utils/cryptoUtils");
const {
  generateMfaChallengeToken,
  generateToken,
} = require("../utils/generateToken");
const { hashPassword, verifyPassword } = require("../utils/passwordHash");
const { recordSecurityEvent } = require("../utils/securityLogger");

async function checkSuspiciousFailures(email, req) {
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
  const recentFailures = await SecurityEvent.countDocuments({
    emailAttempted: email,
    eventType: "LOGIN_FAILED",
    createdAt: { $gte: fifteenMinsAgo },
  });

  if (recentFailures >= 5) {
    await recordSecurityEvent({
      emailAttempted: email,
      eventType: "SUSPICIOUS_ACTIVITY",
      severity: "high",
      message: `Repeated failed login attempts (${recentFailures} in 15m) for ${email}.`,
      req,
    });
  }
}

async function createSessionAndResponse(user, req) {
  const { token, jti } = generateToken(user);
  await Session.create({
    jti,
    userId: user._id,
    userAgent: req.headers["user-agent"]?.slice(0, 200) || "Unknown Device",
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });

  await recordSecurityEvent({
    userId: user._id,
    emailAttempted: user.email,
    eventType: "LOGIN_SUCCESS",
    severity: "low",
    message: `Successful login for ${user.role} account.`,
    req,
  });

  return {
    token,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      mfaEnabled: Boolean(user.mfaEnabled),
    },
  };
}

async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body || {};

    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password, and phone are required.",
      });
    }

    const trimmedName = String(name).trim();
    const normalizedEmail = String(email).trim().toLowerCase();
    const trimmedPhone = String(phone).trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!/^[0-9]{10}$/.test(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: "Phone number must be a valid 10-digit number.",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await hashPassword(String(password));

    // Explicitly assign role "patient" regardless of any client-supplied role
    const createdUser = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
      phone: trimmedPhone,
      role: "patient",
    });

    return res.status(201).json({
      success: true,
      message: "Patient registered successfully",
      data: {
        _id: createdUser._id,
        name: createdUser.name,
        email: createdUser.email,
        phone: createdUser.phone,
        role: createdUser.role,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select(
      "+password +mfaEnabled"
    );

    if (!user) {
      await recordSecurityEvent({
        emailAttempted: normalizedEmail,
        eventType: "LOGIN_FAILED",
        severity: "low",
        message: "Failed login attempt (unknown email).",
        req,
      });
      await checkSuspiciousFailures(normalizedEmail, req);
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        success: false,
        message:
          "Your account has been deactivated. Please contact an administrator.",
      });
    }

    const isMatch = await verifyPassword(String(password), user.password);
    if (!isMatch) {
      await recordSecurityEvent({
        userId: user._id,
        emailAttempted: normalizedEmail,
        eventType: "LOGIN_FAILED",
        severity: "medium",
        message: "Failed login attempt (incorrect password).",
        req,
      });
      await checkSuspiciousFailures(normalizedEmail, req);
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (user.mfaEnabled) {
      const mfaChallengeToken = generateMfaChallengeToken(user);
      return res.status(200).json({
        success: true,
        message: "MFA verification required.",
        data: {
          mfaRequired: true,
          mfaChallengeToken,
        },
      });
    }

    const sessionData = await createSessionAndResponse(user, req);
    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: sessionData,
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyMfaLogin(req, res, next) {
  try {
    const { mfaChallengeToken, code } = req.body || {};
    if (!mfaChallengeToken || !code) {
      return res.status(400).json({
        success: false,
        message: "MFA challenge token and verification code are required.",
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(mfaChallengeToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });
    } catch {
      return res.status(401).json({
        success: false,
        message: "MFA challenge expired or invalid. Please sign in again.",
      });
    }

    if (decoded.purpose !== "mfa_challenge") {
      return res.status(401).json({
        success: false,
        message: "Invalid MFA challenge token.",
      });
    }

    const user = await User.findById(decoded.id).select(
      "+mfaSecretEncrypted +mfaRecoveryCodeHashes +lastAcceptedTotpStep"
    );
    if (!user || !user.mfaEnabled) {
      return res.status(401).json({
        success: false,
        message: "MFA is not enabled for this account.",
      });
    }

    const cleanCode = String(code).trim();
    const secret = decryptSecret(user.mfaSecretEncrypted);
    const totpResult = secret
      ? verifySync({ token: cleanCode, secret })
      : { valid: false };

    let verified = false;
    if (totpResult.valid) {
      // Prevent TOTP code replay within the same time step
      if (user.lastAcceptedTotpStep === totpResult.timeStep) {
        return res.status(401).json({
          success: false,
          message: "This TOTP code has already been used. Wait for the next code.",
        });
      }
      user.lastAcceptedTotpStep = totpResult.timeStep;
      await user.save();
      verified = true;
    } else {
      // Check one-time recovery codes
      const codeHash = crypto
        .createHash("sha256")
        .update(cleanCode.toUpperCase())
        .digest("hex");
      const matchIdx = (user.mfaRecoveryCodeHashes || []).indexOf(codeHash);
      if (matchIdx !== -1) {
        user.mfaRecoveryCodeHashes.splice(matchIdx, 1);
        await user.save();
        verified = true;
      }
    }

    if (!verified) {
      await recordSecurityEvent({
        userId: user._id,
        emailAttempted: user.email,
        eventType: "MFA_FAILED",
        severity: "medium",
        message: "Invalid MFA code during login.",
        req,
      });
      return res.status(401).json({
        success: false,
        message: "Invalid MFA or recovery code.",
      });
    }

    const sessionData = await createSessionAndResponse(user, req);
    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: sessionData,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  verifyMfaLogin,
};
