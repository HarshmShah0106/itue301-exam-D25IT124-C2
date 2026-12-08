import http from "node:http";

const PORT = process.env.PORT || 5000;

const doctors = [
  {
    _id: "65a100000000000000000201",
    name: "Dr. Aarav Mehta",
    specialization: "Cardiology",
    consultationFee: 800,
    isAvailable: true,
    availability: ["Mon", "Wed", "Fri", "Sat"],
    experience: "14 yrs",
  },
  {
    _id: "65a100000000000000000202",
    name: "Dr. Priya Shah",
    specialization: "Dermatology",
    consultationFee: 500,
    isAvailable: true,
    availability: ["Tue", "Thu", "Sat"],
    experience: "9 yrs",
  },
  {
    _id: "65a100000000000000000203",
    name: "Dr. Rohan Patel",
    specialization: "Orthopaedics",
    consultationFee: 1000,
    isAvailable: true,
    availability: ["Mon", "Tue", "Thu", "Fri"],
    experience: "12 yrs",
  },
  {
    _id: "65a100000000000000000204",
    name: "Dr. Kavita Rao",
    specialization: "Pediatrics",
    consultationFee: 600,
    isAvailable: false,
    availability: ["On Leave"],
    experience: "11 yrs",
  },
];

let appointmentSeq = 1007;

const appointments = [
  {
    _id: "65b200000000000000001001",
    appointmentNo: "MS-1001",
    doctorId: {
      _id: "65a100000000000000000201",
      name: "Dr. Aarav Mehta",
      specialization: "Cardiology",
    },
    date: "2026-12-10",
    timeSlot: "09:30",
    visitType: "in-person",
    status: "booked",
    fee: 800,
  },
  {
    _id: "65b200000000000000001002",
    appointmentNo: "MS-1002",
    doctorId: {
      _id: "65a100000000000000000202",
      name: "Dr. Priya Shah",
      specialization: "Dermatology",
    },
    date: "2026-12-11",
    timeSlot: "10:30",
    visitType: "video",
    status: "booked",
    fee: 400,
  },
  {
    _id: "65b200000000000000001003",
    appointmentNo: "MS-1003",
    doctorId: {
      _id: "65a100000000000000000203",
      name: "Dr. Rohan Patel",
      specialization: "Orthopaedics",
    },
    date: "2026-12-08",
    timeSlot: "11:00",
    visitType: "in-person",
    status: "checked-in",
    fee: 1000,
  },
  {
    _id: "65b200000000000000001004",
    appointmentNo: "MS-1004",
    doctorId: {
      _id: "65a100000000000000000201",
      name: "Dr. Aarav Mehta",
      specialization: "Cardiology",
    },
    date: "2026-12-08",
    timeSlot: "10:00",
    visitType: "video",
    status: "in-consultation",
    fee: 640,
  },
  {
    _id: "65b200000000000000001005",
    appointmentNo: "MS-1005",
    doctorId: {
      _id: "65a100000000000000000202",
      name: "Dr. Priya Shah",
      specialization: "Dermatology",
    },
    date: "2026-12-04",
    timeSlot: "12:00",
    visitType: "in-person",
    status: "completed",
    fee: 500,
  },
  {
    _id: "65b200000000000000001006",
    appointmentNo: "MS-1006",
    doctorId: {
      _id: "65a100000000000000000203",
      name: "Dr. Rohan Patel",
      specialization: "Orthopaedics",
    },
    date: "2026-12-02",
    timeSlot: "09:00",
    visitType: "video",
    status: "cancelled",
    fee: 800,
  },
];

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function isAuthorized(req) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  return token.startsWith("mock-token-");
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  // GET /api/v1/doctors
  if (req.method === "GET" && pathname === "/api/v1/doctors") {
    return sendJson(res, 200, { success: true, data: doctors });
  }

  // Protected appointment routes
  if (pathname.startsWith("/api/v1/appointments")) {
    if (!isAuthorized(req)) {
      return sendJson(res, 401, {
        success: false,
        message: "Unauthorized. Your session has expired.",
      });
    }

    // GET /api/v1/appointments/my
    if (req.method === "GET" && pathname === "/api/v1/appointments/my") {
      return sendJson(res, 200, { success: true, data: appointments });
    }

    // POST /api/v1/appointments
    if (req.method === "POST" && pathname === "/api/v1/appointments") {
      try {
        const body = await readJsonBody(req);
        const { doctorId, date, timeSlot, visitType } = body;

        if (!doctorId || !date || !timeSlot || !visitType) {
          return sendJson(res, 400, {
            success: false,
            message: "doctorId, date, timeSlot, and visitType are required.",
          });
        }

        if (visitType !== "in-person" && visitType !== "video") {
          return sendJson(res, 400, {
            success: false,
            message: "Invalid visitType. Must be 'in-person' or 'video'.",
          });
        }

        const doctor = doctors.find((d) => d._id === doctorId);
        if (!doctor) {
          return sendJson(res, 400, {
            success: false,
            message: "Selected doctor was not found.",
          });
        }

        if (!doctor.isAvailable) {
          return sendJson(res, 400, {
            success: false,
            message: `${doctor.name} is currently unavailable for booking.`,
          });
        }

        const conflict = appointments.find(
          (a) =>
            a.doctorId._id === doctor._id &&
            a.date === date &&
            a.timeSlot === timeSlot &&
            a.status !== "cancelled"
        );

        if (conflict) {
          return sendJson(res, 409, {
            success: false,
            message: "This time slot is already booked.",
          });
        }

        const calculatedFee = Math.round(
          doctor.consultationFee * (visitType === "video" ? 0.8 : 1)
        );
        const nextNum = appointmentSeq++;
        const newAppointment = {
          _id: `65b20000000000000000${nextNum}`,
          appointmentNo: `MS-${nextNum}`,
          doctorId: {
            _id: doctor._id,
            name: doctor.name,
            specialization: doctor.specialization,
          },
          date,
          timeSlot,
          visitType,
          status: "booked",
          fee: calculatedFee,
        };

        appointments.unshift(newAppointment);
        return sendJson(res, 201, { success: true, data: newAppointment });
      } catch (err) {
        return sendJson(res, 400, {
          success: false,
          message: err.message || "Invalid request payload.",
        });
      }
    }

    // PATCH /api/v1/appointments/:id/cancel
    const cancelMatch = /^\/api\/v1\/appointments\/([^/]+)\/cancel$/.exec(
      pathname
    );
    if (req.method === "PATCH" && cancelMatch) {
      const id = cancelMatch[1];
      const index = appointments.findIndex((a) => a._id === id);

      if (index === -1) {
        return sendJson(res, 404, {
          success: false,
          message: "Appointment not found.",
        });
      }

      if (appointments[index].status !== "booked") {
        return sendJson(res, 400, {
          success: false,
          message: "Only booked appointments can be cancelled.",
        });
      }

      appointments[index] = {
        ...appointments[index],
        status: "cancelled",
      };

      return sendJson(res, 200, {
        success: true,
        data: appointments[index],
      });
    }
  }

  return sendJson(res, 404, {
    success: false,
    message: "Endpoint not found.",
  });
});

server.listen(PORT, () => {
  console.log(
    `[MediSlot Dev Mock API] Listening on http://localhost:${PORT}/api/v1`
  );
});
