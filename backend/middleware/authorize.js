const { recordSecurityEvent } = require("../utils/securityLogger");

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!roles.includes(req.user.role)) {
      recordSecurityEvent({
        userId: req.user.id,
        eventType: "FORBIDDEN_ACCESS",
        severity: "medium",
        message: `Role '${req.user.role}' denied on ${req.method} ${req.originalUrl}`,
        req,
      });

      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    return next();
  };
}

module.exports = authorize;
