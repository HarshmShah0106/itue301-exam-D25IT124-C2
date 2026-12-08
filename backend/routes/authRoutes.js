const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  login,
  register,
  verifyMfaLogin,
} = require("../controllers/authController");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication requests. Please try again later.",
  },
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/mfa/verify-login", authLimiter, verifyMfaLogin);

module.exports = router;
