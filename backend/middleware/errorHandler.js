function errorHandler(err, req, res, next) {
  // Handle malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON request body",
    });
  }

  const statusCode = err.statusCode || err.status || 500;
  const isClientError = statusCode >= 400 && statusCode < 500;

  if (!isClientError) {
    console.error("[ServerError]", err.message);
  }

  return res.status(isClientError ? statusCode : 500).json({
    success: false,
    message: isClientError ? err.message : "Internal server error",
  });
}

module.exports = errorHandler;
