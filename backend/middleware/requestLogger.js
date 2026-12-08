function requestLogger(req, res, next) {
  const start = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - start;
    const cleanPath = req.originalUrl.split("?")[0];
    console.log(
      `[${req.method}] [${cleanPath}] [${res.statusCode}] [${duration} ms]`
    );
  });

  next();
}

module.exports = requestLogger;
