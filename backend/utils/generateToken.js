const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

function generateToken(user, jti = crypto.randomUUID()) {
  const token = jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      jti,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "1h",
      algorithm: "HS256",
    }
  );
  return { token, jti };
}

function generateMfaChallengeToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      purpose: "mfa_challenge",
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "5m",
      algorithm: "HS256",
    }
  );
}

module.exports = generateToken;
module.exports.generateToken = generateToken;
module.exports.generateMfaChallengeToken = generateMfaChallengeToken;
