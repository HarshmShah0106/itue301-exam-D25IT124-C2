const NodeCache = require("node-cache");

// Shared in-memory cache instance with 60-second TTL
const cache = new NodeCache({
  stdTTL: 60,
  checkperiod: 30,
});

module.exports = cache;
