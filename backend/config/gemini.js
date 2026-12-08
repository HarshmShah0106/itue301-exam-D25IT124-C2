const { GoogleGenAI } = require("@google/genai");

function isAiConfigured() {
  return (
    process.env.AI_ENABLED === "true" &&
    typeof process.env.GEMINI_API_KEY === "string" &&
    process.env.GEMINI_API_KEY.trim().length > 0
  );
}

function getGeminiClient() {
  if (!isAiConfigured()) return null;
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
}

function getGeminiModel() {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
}

module.exports = {
  isAiConfigured,
  getGeminiClient,
  getGeminiModel,
};
