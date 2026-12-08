const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  disableMfa,
  enableMfa,
  getLoginActivity,
  getSessions,
  revokeAllSessions,
  revokeSession,
  setupMfa,
} = require("../controllers/securityController");
const authGuard = require("../middleware/authGuard");

const router = express.Router();

const mfaLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many MFA verification attempts. Please try again later.",
  },
});

router.use(authGuard);

router.post("/mfa/setup", mfaLimiter, setupMfa);
router.post("/mfa/enable", mfaLimiter, enableMfa);
router.post("/mfa/disable", mfaLimiter, disableMfa);

router.get("/sessions", getSessions);
router.delete("/sessions", revokeAllSessions);
router.delete("/sessions/:jti", revokeSession);

router.get("/login-activity", getLoginActivity);

module.exports = router;
