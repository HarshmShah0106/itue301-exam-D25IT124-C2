require("dotenv").config();
const cors = require("cors");
const express = require("express");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");
const requestLogger = require("./middleware/requestLogger");
const appointmentRoutes = require("./routes/appointmentRoutes");
const authRoutes = require("./routes/authRoutes");
const doctorRoutes = require("./routes/doctorRoutes");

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
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/appointments", appointmentRoutes);

// 5. 404 handler
app.use(notFound);

// 6. Global error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    validateEnv();
    await connectDB();
    app.listen(PORT, () => {
      console.log(`MediSlot Express API running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start MediSlot server:", err.message);
    process.exit(1);
  }
}

startServer();
