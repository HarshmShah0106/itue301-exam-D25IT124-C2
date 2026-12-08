require("dotenv").config();
const http = require("node:http");
const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const swaggerUi = require("swagger-ui-express");
const connectDB = require("./config/db");
const { initSocket } = require("./config/socket");
const swaggerSpec = require("./config/swagger");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");
const requestLogger = require("./middleware/requestLogger");
const appointmentRoutes = require("./routes/appointmentRoutes");
const authRoutes = require("./routes/authRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const securityRoutes = require("./routes/securityRoutes");
const adminRoutes = require("./routes/adminRoutes");
const aiRoutes = require("./routes/aiRoutes");

// Register asynchronous reminder listener once at startup
require("./listeners/reminderListener");

const REQUIRED_ENV_VARS = ["MONGO_URI", "JWT_SECRET"];

function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }
}

const app = express();

// 1. Global requestLogger before body parsing so malformed JSON requests are logged too
app.use(requestLogger);

// 2. CORS for the React frontend
const allowedOrigins = [
  process.env.CLIENT_URL || "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:4173",
];

app.use(
  cors({
    origin(origin, callback) {
      // Allow requests with no Origin header (curl, Postman, server-to-server)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed"));
    },
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["X-Cache"],
  })
);

// 3. JSON body parser
app.use(express.json());

// 4. Application routes
app.get("/api/v1/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    status: dbReady ? "ok" : "degraded",
    database: dbReady ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

if (process.env.NODE_ENV !== "production" || process.env.ENABLE_API_DOCS === "true") {
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/appointments", appointmentRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/security", securityRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/ai", aiRoutes);

// 5. 404 handler
app.use(notFound);

// 6. Global error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    validateEnv();
    await connectDB();
    const httpServer = http.createServer(app);
    initSocket(httpServer, allowedOrigins);
    httpServer.listen(PORT, () => {
      console.log(`MediSlot Express API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start MediSlot server:", err.message);
    process.exit(1);
  }
}

startServer();
