function errorHandler(err, req, res, next) {
  // 1. Malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON request body.",
    });
  }

  // 2. Mongoose ValidationError
  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  // 3. MongoDB Duplicate Key Error (E11000)
  if (err.code === 11000) {
    const conflictFields = Object.keys(err.keyPattern || err.keyValue || {});
    if (conflictFields.includes("email")) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }
    if (conflictFields.includes("appointmentNo")) {
      return res.status(409).json({
        success: false,
        message: "Appointment number conflict. Please retry.",
      });
    }
    return res.status(409).json({
      success: false,
      message: "Duplicate record violates unique constraint.",
    });
  }

  // 4. Mongoose CastError (invalid ObjectId / field type)
  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: "Invalid resource ID.",
    });
  }

  // 5. Known application errors vs unexpected server errors
  const statusCode = err.statusCode || err.status || 500;
  const isClientError = statusCode >= 400 && statusCode < 500;

  if (!isClientError) {
    console.error("[ServerError]", err.message);
  }

  return res.status(isClientError ? statusCode : 500).json({
    success: false,
    message: isClientError ? err.message : "Internal server error.",
  });
}

module.exports = errorHandler;
