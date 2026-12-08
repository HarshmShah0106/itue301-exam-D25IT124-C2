const express = require("express");
const {
  askAssistant,
  getAdminAiInsights,
  getAiStatus,
} = require("../controllers/aiController");
const aiRateLimiter = require("../middleware/aiRateLimiter");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");

const router = express.Router();

router.use(authGuard);

router.get("/status", getAiStatus);
router.post("/assistant", aiRateLimiter, askAssistant);
router.post(
  "/admin-insights",
  authorize("admin"),
  aiRateLimiter,
  getAdminAiInsights
);

module.exports = router;
