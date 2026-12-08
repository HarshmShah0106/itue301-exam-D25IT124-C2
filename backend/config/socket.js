const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctor");
const Session = require("../models/Session");

let ioInstance = null;

function initSocket(httpServer, allowedOrigins) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error("CORS origin not allowed"));
      },
      methods: ["GET", "POST", "PATCH"],
    },
  });

  // Handshake JWT + Session revocation authentication
  ioInstance.use(async (socket, next) => {
    try {
      const rawToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith("Bearer ")
          ? socket.handshake.headers.authorization.slice(7).trim()
          : "");

      if (!rawToken) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(rawToken, process.env.JWT_SECRET, {
        algorithms: ["HS256"],
      });

      if (decoded.jti) {
        const session = await Session.findOne(
          { jti: decoded.jti },
          "isRevoked"
        ).lean();
        if (!session || session.isRevoked) {
          return next(new Error("Session revoked"));
        }
      }

      socket.user = {
        id: decoded.id,
        role: decoded.role,
      };
      return next();
    } catch {
      return next(new Error("Invalid or expired token"));
    }
  });

  ioInstance.on("connection", async (socket) => {
    const { id, role } = socket.user;

    // Server-derived private rooms
    socket.join(`user:${id}`);

    if (role === "doctor") {
      try {
        const doctorProfile = await Doctor.findOne({ userId: id }, "_id").lean();
        if (doctorProfile) {
          socket.join(`doctor:${doctorProfile._id.toString()}`);
        }
      } catch {
        // Ignore lookup error on connect
      }
    }
  });

  return ioInstance;
}

function getIO() {
  return ioInstance;
}

function emitToUser(userId, event, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
}

function emitToDoctor(doctorId, event, payload) {
  if (!ioInstance || !doctorId) return;
  ioInstance.to(`doctor:${doctorId.toString()}`).emit(event, payload);
}

function emitToAll(event, payload) {
  if (!ioInstance) return;
  ioInstance.emit(event, payload);
}

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToDoctor,
  emitToAll,
};
