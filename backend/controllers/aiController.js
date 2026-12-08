const { isAiConfigured } = require("../config/gemini");
const {
  runAdminInsights,
  runAssistantQuery,
} = require("../services/geminiService");

async function getAiStatus(req, res) {
  return res.status(200).json({
    success: true,
    data: { aiEnabled: isAiConfigured() },
  });
}

async function askAssistant(req, res, next) {
  try {
    const message = String(req.body?.message || "").trim();
    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Please enter a question for the assistant.",
      });
    }
    if (message.length > 400) {
      return res.status(400).json({
        success: false,
        message: "Message must be 400 characters or fewer.",
      });
    }

    const result = await runAssistantQuery(message);
    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAdminAiInsights(req, res, next) {
  try {
    const { mode = "analytics", aggregateData = {}, question = "" } =
      req.body || {};

    const safeMode = mode === "security" ? "security" : "analytics";
    const result = await runAdminInsights({
      mode: safeMode,
      aggregateData,
      question: String(question).slice(0, 300),
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAiStatus,
  askAssistant,
  getAdminAiInsights,
};
