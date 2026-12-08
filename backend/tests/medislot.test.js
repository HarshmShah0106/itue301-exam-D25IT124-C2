const test = require("node:test");
const assert = require("node:assert/strict");
const { hashPassword, verifyPassword } = require("../utils/passwordHash");
const { encryptSecret, decryptSecret, maskIp } = require("../utils/cryptoUtils");
const { isRealCalendarDate } = require("../utils/dateUtils");
const { isAiConfigured } = require("../config/gemini");

test("3-round salting produces unique hashes and verifies correctly", async () => {
  const h1 = await hashPassword("TestPass123");
  const h2 = await hashPassword("TestPass123");
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword("TestPass123", h1), true);
  assert.equal(await verifyPassword("WrongPass", h1), false);
});

test("AES-256-GCM TOTP secret encryption round-trips cleanly", () => {
  const encrypted = encryptSecret("JBSWY3DPEHPK3PXP");
  assert.notEqual(encrypted, "JBSWY3DPEHPK3PXP");
  assert.equal(decryptSecret(encrypted), "JBSWY3DPEHPK3PXP");
});

test("maskIp hides last octets of IPv4 addresses", () => {
  assert.equal(maskIp("::ffff:192.168.1.45"), "192.168.x.x");
});

test("isRealCalendarDate rejects impossible calendar dates", () => {
  assert.equal(isRealCalendarDate("2026-12-10"), true);
  assert.equal(isRealCalendarDate("2026-02-30"), false);
  assert.equal(isRealCalendarDate("not-a-date"), false);
});

test("isAiConfigured returns false when GEMINI_API_KEY is empty", () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "";
  assert.equal(isAiConfigured(), false);
  process.env.GEMINI_API_KEY = prevKey;
});
