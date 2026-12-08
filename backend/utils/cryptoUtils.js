const crypto = require("node:crypto");

function getEncryptionKey() {
  const source =
    process.env.MFA_ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    "fallback-dev-key";
  return crypto.createHash("sha256").update(source).digest();
}

function encryptSecret(plainText) {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(plainText), "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString(
    "hex"
  )}`;
}

function decryptSecret(payload) {
  if (!payload) return null;
  const [ivHex, tagHex, dataHex] = String(payload).split(":");
  if (!ivHex || !tagHex || !dataHex) return null;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function maskIp(rawIp) {
  if (!rawIp) return "unknown";
  const cleaned = String(rawIp).replace(/^::ffff:/, "");
  if (cleaned.includes(".")) {
    const parts = cleaned.split(".");
    return `${parts[0]}.${parts[1]}.x.x`;
  }
  return "masked-ipv6";
}

module.exports = {
  encryptSecret,
  decryptSecret,
  maskIp,
};
