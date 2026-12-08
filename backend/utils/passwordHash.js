const crypto = require("node:crypto");
const bcrypt = require("bcrypt");

const BCRYPT_ROUNDS = 10;
const SALT_LAYERS = 3;

function applySaltRound(input, salt) {
  return crypto.createHmac("sha256", salt).update(input).digest("hex");
}

/**
 * Applies 3 independent cryptographic salting rounds before bcrypt hashing
 * so that identical passwords never produce identical hashes in MongoDB.
 */
async function hashPassword(plainPassword) {
  const salts = [];
  let value = String(plainPassword);

  for (let i = 0; i < SALT_LAYERS; i += 1) {
    const salt = crypto.randomBytes(16).toString("hex");
    salts.push(salt);
    value = applySaltRound(value, salt);
  }

  const bcryptHash = await bcrypt.hash(value, BCRYPT_ROUNDS);
  return `3salt$${salts.join("$")}$${bcryptHash}`;
}

async function verifyPassword(plainPassword, storedHash) {
  if (!storedHash) return false;

  if (storedHash.startsWith("3salt$")) {
    const parts = storedHash.split("$");
    // Format: 3salt$<salt1>$<salt2>$<salt3>$<bcryptHash...>
    if (parts.length < 5) return false;

    const salts = parts.slice(1, 1 + SALT_LAYERS);
    const bcryptHash = parts.slice(1 + SALT_LAYERS).join("$");

    let value = String(plainPassword);
    for (const salt of salts) {
      value = applySaltRound(value, salt);
    }

    return bcrypt.compare(value, bcryptHash);
  }

  // Backward-compatible fallback for standard bcrypt hashes
  return bcrypt.compare(String(plainPassword), storedHash);
}

module.exports = {
  hashPassword,
  verifyPassword,
};
