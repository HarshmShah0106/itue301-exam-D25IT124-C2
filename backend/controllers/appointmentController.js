const crypto = require("node:crypto");
const mongoose = require("mongoose");
const PDFDocument = require("pdfkit");
const QRCode = require("qrcode");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const appointmentEvents = require("../events/appointmentEvents");
const { emitToDoctor, emitToUser } = require("../config/socket");
const { createAndEmitNotification } = require("./notificationController");
const {
  ALLOWED_SLOTS,
  ALLOWED_STATUSES,
  NEXT_STATUS,
} = require("../constants/appointmentConstants");
const {
  getClinicTodayString,
  isRealCalendarDate,
} = require("../utils/dateUtils");

function generateAppointmentNo() {
  return `MS${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;
}

async function bookAppointment(req, res, next) {
  try {
    const patientId = req.user.id;
    const { doctorId, date, timeSlot, visitType } = req.body;

    // Step 2: Retrieve doctor & check availability
    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: "Selected doctor is unavailable or does not exist.",
      });
    }

    // Step 3: Normalize appointment date to UTC midnight
    const normalizedDate = new Date(`${date.trim()}T00:00:00.000Z`);

    // Step 4: Detect non-cancelled slot conflicts
    const existingAppointment = await Appointment.findOne({
      doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: "cancelled" },
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message:
          "This doctor already has an appointment for the selected date and time slot.",
      });
    }

    // Step 5: Calculate fee on the server (ignore any client-supplied fee)
    const fee =
      visitType === "video"
        ? Math.round(doctor.consultationFee * 0.8)
        : doctor.consultationFee;

    const now = new Date();

    // Step 6 & 7: Generate unique MS* appointmentNo and save with initial statusHistory
    let appointment;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        appointment = await Appointment.create({
          appointmentNo: generateAppointmentNo(),
          patientId,
          doctorId,
          date: normalizedDate,
          timeSlot,
          visitType,
          fee,
          status: "booked",
          statusHistory: [
            {
              status: "booked",
              timestamp: now,
              changedBy: patientId,
            },
          ],
        });
        break;
      } catch (createErr) {
        const isAppointmentNoCollision =
          createErr?.code === 11000 &&
          createErr?.keyPattern?.appointmentNo &&
          attempt === 0;
        if (!isAppointmentNoCollision) {
          throw createErr;
        }
      }
    }

    const populatedAppointment = await Appointment.findById(appointment._id)
      .select("-statusHistory.changedBy")
      .populate("doctorId", "name specialization");

    // Emit non-blocking EventEmitter event + Socket.IO + persistent notification
    appointmentEvents.emit("appointment-booked", {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date,
      timeSlot: appointment.timeSlot,
    });

    emitToUser(patientId, "appointment:booked", populatedAppointment);
    emitToDoctor(doctorId, "appointment:booked", populatedAppointment);
    emitToDoctor(doctorId, "queue:updated", { doctorId });

    createAndEmitNotification({
      userId: patientId,
      type: "appointment_booked",
      title: "Appointment Booked",
      message: `Your appointment #${appointment.appointmentNo} with ${doctor.name} at ${timeSlot} is confirmed.`,
      relatedAppointmentId: appointment._id,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully.",
      data: populatedAppointment,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1 })
      .select("-statusHistory.changedBy")
      .populate("doctorId", "name specialization");

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
}

// Supplementary authenticated endpoint for the DoctorPanel workflow
async function getDoctorAppointments(req, res, next) {
  try {
    const doctorProfile = await Doctor.findOne({ userId: req.user.id });
    if (!doctorProfile) {
      return res.status(200).json({
        success: true,
        data: [],
      });
    }

    const appointments = await Appointment.find({
      doctorId: doctorProfile._id,
    })
      .sort({ date: -1, timeSlot: 1 })
      .select("-statusHistory.changedBy")
      .populate("patientId", "name phone")
      .populate("doctorId", "name specialization");

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const { id } = req.params;

    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You can only cancel your own appointments.",
      });
    }

    if (appointment.status !== "booked") {
      return res.status(400).json({
        success: false,
        message: "Only booked appointments can be cancelled.",
      });
    }

    // Atomic conditional update + statusHistory append
    const updatedAppointment = await Appointment.findOneAndUpdate(
      { _id: id, patientId: req.user.id, status: "booked" },
      {
        $set: { status: "cancelled" },
        $unset: { qrTokenHash: "", qrTokenExpiresAt: "" },
        $push: {
          statusHistory: {
            status: "cancelled",
            timestamp: new Date(),
            changedBy: req.user.id,
          },
        },
      },
      { new: true, runValidators: true }
    )
      .select("-statusHistory.changedBy")
      .populate("doctorId", "name specialization");

    if (!updatedAppointment) {
      return res.status(400).json({
        success: false,
        message: "Only booked appointments can be cancelled.",
      });
    }

    emitToUser(req.user.id, "appointment:cancelled", updatedAppointment);
    emitToDoctor(appointment.doctorId, "appointment:cancelled", updatedAppointment);
    emitToDoctor(appointment.doctorId, "queue:updated", {
      doctorId: appointment.doctorId,
    });

    createAndEmitNotification({
      userId: req.user.id,
      type: "appointment_cancelled",
      title: "Appointment Cancelled",
      message: `Appointment #${updatedAppointment.appointmentNo} has been cancelled.`,
      relatedAppointmentId: updatedAppointment._id,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
      data: updatedAppointment,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const { id } = req.params;
    const requestedStatus = req.body?.status;

    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    if (!requestedStatus || !ALLOWED_STATUSES.includes(requestedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status value.",
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // Ensure doctor can manage only appointments assigned to their own doctor profile
    const doctorProfile = await Doctor.findOne({ userId: req.user.id });
    if (
      doctorProfile &&
      appointment.doctorId.toString() !== doctorProfile._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message:
          "You can only update appointments assigned to your own doctor profile.",
      });
    }

    if (NEXT_STATUS[appointment.status] !== requestedStatus) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status transition.",
      });
    }

    // Atomic conditional update + statusHistory append
    const updatedAppointment = await Appointment.findOneAndUpdate(
      { _id: id, status: appointment.status },
      {
        $set: { status: requestedStatus },
        $push: {
          statusHistory: {
            status: requestedStatus,
            timestamp: new Date(),
            changedBy: req.user.id,
          },
        },
      },
      { new: true, runValidators: true }
    )
      .select("-statusHistory.changedBy")
      .populate("patientId", "name phone")
      .populate("doctorId", "name specialization");

    if (!updatedAppointment) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status transition.",
      });
    }

    emitToUser(
      appointment.patientId,
      "appointment:status-changed",
      updatedAppointment
    );
    emitToDoctor(
      appointment.doctorId,
      "appointment:status-changed",
      updatedAppointment
    );
    emitToDoctor(appointment.doctorId, "queue:updated", {
      doctorId: appointment.doctorId,
    });

    createAndEmitNotification({
      userId: appointment.patientId,
      type:
        requestedStatus === "in-consultation"
          ? "consultation_ready"
          : "status_updated",
      title:
        requestedStatus === "in-consultation"
          ? "Doctor Ready for Consultation"
          : "Appointment Status Updated",
      message: `Appointment #${updatedAppointment.appointmentNo} is now ${requestedStatus}.`,
      relatedAppointmentId: updatedAppointment._id,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment status updated successfully.",
      data: updatedAppointment,
    });
  } catch (err) {
    return next(err);
  }
}

async function rescheduleAppointment(req, res, next) {
  try {
    const { id } = req.params;
    const { date, timeSlot } = req.body || {};

    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    if (!date || !isRealCalendarDate(String(date))) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date.",
      });
    }

    const dateStr = String(date).trim();
    if (dateStr < getClinicTodayString()) {
      return res.status(400).json({
        success: false,
        message: "Appointment date cannot be in the past.",
      });
    }

    if (!ALLOWED_SLOTS.includes(timeSlot)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time slot.",
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You can only reschedule your own appointments.",
      });
    }

    if (appointment.status !== "booked") {
      return res.status(400).json({
        success: false,
        message: "Only booked appointments can be rescheduled.",
      });
    }

    const doctor = await Doctor.findById(appointment.doctorId);
    if (!doctor || !doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: "Selected doctor is currently unavailable.",
      });
    }

    const normalizedDate = new Date(`${dateStr}T00:00:00.000Z`);

    const conflict = await Appointment.findOne({
      _id: { $ne: id },
      doctorId: appointment.doctorId,
      date: normalizedDate,
      timeSlot,
      status: { $ne: "cancelled" },
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message:
          "This doctor already has an appointment for the selected date and time slot.",
      });
    }

    const updatedAppointment = await Appointment.findOneAndUpdate(
      { _id: id, patientId: req.user.id, status: "booked" },
      {
        $set: {
          date: normalizedDate,
          timeSlot,
        },
        $unset: { qrTokenHash: "", qrTokenExpiresAt: "" },
        $push: {
          rescheduleHistory: {
            previousDate: appointment.date,
            previousTimeSlot: appointment.timeSlot,
            newDate: normalizedDate,
            newTimeSlot: timeSlot,
            rescheduledAt: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    )
      .select("-statusHistory.changedBy")
      .populate("doctorId", "name specialization");

    if (!updatedAppointment) {
      return res.status(400).json({
        success: false,
        message: "Only booked appointments can be rescheduled.",
      });
    }

    emitToUser(req.user.id, "appointment:rescheduled", updatedAppointment);
    emitToDoctor(
      appointment.doctorId,
      "appointment:rescheduled",
      updatedAppointment
    );
    emitToDoctor(appointment.doctorId, "queue:updated", {
      doctorId: appointment.doctorId,
    });

    createAndEmitNotification({
      userId: req.user.id,
      type: "appointment_rescheduled",
      title: "Appointment Rescheduled",
      message: `Appointment #${updatedAppointment.appointmentNo} moved to ${dateStr} at ${timeSlot}.`,
      relatedAppointmentId: updatedAppointment._id,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment rescheduled successfully.",
      data: updatedAppointment,
    });
  } catch (err) {
    return next(err);
  }
}

async function getWaitingRoomStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findById(id)
      .populate("doctorId", "name specialization")
      .lean();

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "Access denied.",
      });
    }

    const activeQueue = await Appointment.find(
      {
        doctorId: appointment.doctorId._id,
        date: appointment.date,
        status: { $in: ["checked-in", "booked"] },
      },
      "_id timeSlot status"
    ).lean();

    // Checked-in patients take priority over booked, then ordered by timeSlot
    activeQueue.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "checked-in" ? -1 : 1;
      }
      return a.timeSlot.localeCompare(b.timeSlot);
    });

    const inConsultationNow = await Appointment.exists({
      doctorId: appointment.doctorId._id,
      date: appointment.date,
      status: "in-consultation",
    });

    let queuePosition = null;
    let patientsAhead = null;
    let estimatedWaitLabel = "Estimate unavailable";

    if (appointment.status === "in-consultation") {
      queuePosition = 0;
      patientsAhead = 0;
      estimatedWaitLabel = "In consultation now";
    } else if (
      appointment.status === "checked-in" ||
      appointment.status === "booked"
    ) {
      const idx = activeQueue.findIndex(
        (item) => item._id.toString() === appointment._id.toString()
      );
      if (idx !== -1) {
        queuePosition = idx + 1;
        patientsAhead = idx + (inConsultationNow ? 1 : 0);
        estimatedWaitLabel =
          patientsAhead === 0
            ? "Next in queue (~5 mins configurable estimate)"
            : `~${patientsAhead * 15} mins (15 mins/patient estimate)`;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        appointmentNo: appointment.appointmentNo,
        doctorName: appointment.doctorId?.name,
        status: appointment.status,
        queuePosition,
        patientsAhead,
        consultationReady: appointment.status === "in-consultation",
        estimatedWaitLabel,
        lastUpdatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function downloadAppointmentPass(req, res, next) {
  try {
    const { id } = req.params;
    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID.",
      });
    }

    const appointment = await Appointment.findById(id)
      .populate("patientId", "name")
      .populate("doctorId", "name specialization");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const isOwner = appointment.patientId?._id?.toString() === req.user.id;
    let isAssignedDoctor = false;
    if (req.user.role === "doctor") {
      const docProfile = await Doctor.findOne({ userId: req.user.id });
      isAssignedDoctor =
        docProfile &&
        appointment.doctorId?._id?.toString() === docProfile._id.toString();
    }

    if (!isOwner && !isAssignedDoctor && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to download this appointment pass.",
      });
    }

    // Generate opaque single-use QR token for booked appointments
    let qrBuffer = null;
    let rawToken = null;
    if (appointment.status === "booked") {
      rawToken = crypto.randomBytes(24).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
      const expiresAt = new Date(
        Math.max(
          Date.now() + 24 * 60 * 60 * 1000,
          new Date(appointment.date).getTime() + 24 * 60 * 60 * 1000
        )
      );

      await Appointment.updateOne(
        { _id: appointment._id },
        { $set: { qrTokenHash: tokenHash, qrTokenExpiresAt: expiresAt } }
      );

      const qrPayload = JSON.stringify({
        appointmentNo: appointment.appointmentNo,
        token: rawToken,
      });
      qrBuffer = await QRCode.toBuffer(qrPayload, { width: 150, margin: 1 });
    }

    const doc = new PDFDocument({ size: "A4", margin: 50 });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="MediSlot-Pass-${appointment.appointmentNo}.pdf"`
    );
    doc.pipe(res);

    // Header Branding
    doc
      .rect(50, 45, 495, 64)
      .fill("#0F172A");
    doc
      .fillColor("#FFFFFF")
      .fontSize(22)
      .text("MediSlot", 68, 60, { continued: true })
      .fillColor("#2DD4BF")
      .text("  Clinic Appointment Pass");
    doc
      .fillColor("#CBD5E1")
      .fontSize(10)
      .text(`Appointment #${appointment.appointmentNo}`, 68, 88);

    doc.moveDown(3);
    doc.fillColor("#0F172A").fontSize(13).text("Appointment Details", 50, 130);
    doc.moveTo(50, 148).lineTo(545, 148).stroke("#E2E8F0");

    const isoDate = new Date(appointment.date).toISOString().slice(0, 10);
    const [y, m, d] = isoDate.split("-");
    const formattedDate = `${d}/${m}/${y}`;

    const rows = [
      ["Patient Name", appointment.patientId?.name || "Patient"],
      ["Doctor", appointment.doctorId?.name || "Specialist"],
      ["Specialization", appointment.doctorId?.specialization || "General"],
      ["Date", formattedDate],
      ["Time Slot", appointment.timeSlot],
      [
        "Visit Type",
        appointment.visitType === "video"
          ? "Video Consultation"
          : "In-Person Clinic",
      ],
      ["Status", appointment.status.toUpperCase()],
      ["Consultation Fee", `INR ${appointment.fee} (Payable / Scheduled)`],
    ];

    let yPos = 162;
    for (const [label, value] of rows) {
      doc.fontSize(10).fillColor("#64748B").text(label, 50, yPos);
      doc.fontSize(11).fillColor("#0F172A").text(value, 200, yPos);
      yPos += 24;
    }

    doc.moveTo(50, yPos + 6).lineTo(545, yPos + 6).stroke("#E2E8F0");
    doc
      .fontSize(10)
      .fillColor("#0F766E")
      .text(
        "Instructions: Arrive 10 minutes early for in-person visits or join 5 minutes early for video consultations.",
        50,
        yPos + 18,
        { width: 320 }
      );

    if (qrBuffer) {
      doc.image(qrBuffer, 405, 160, { width: 135 });
      doc
        .fontSize(8)
        .fillColor("#64748B")
        .text(`Verification Code: ${rawToken}`, 50, yPos + 54, { width: 495 });
    } else {
      doc
        .fontSize(9)
        .fillColor("#B91C1C")
        .text(
          "QR Check-In is only active for appointments in 'booked' status.",
          50,
          yPos + 54
        );
    }

    doc.end();
    return undefined;
  } catch (err) {
    return next(err);
  }
}

async function verifyQrCheckIn(req, res, next) {
  try {
    const { appointmentNo, token } = req.body || {};

    if (!appointmentNo || !token) {
      return res.status(400).json({
        success: false,
        message: "appointmentNo and verification token are required.",
      });
    }

    const appointment = await Appointment.findOne({
      appointmentNo: String(appointmentNo).trim(),
    }).select("+qrTokenHash +qrTokenExpiresAt");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    const doctorProfile = await Doctor.findOne({ userId: req.user.id });
    if (
      doctorProfile &&
      appointment.doctorId.toString() !== doctorProfile._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only check in appointments assigned to your profile.",
      });
    }

    if (appointment.status !== "booked") {
      return res.status(400).json({
        success: false,
        message: `Appointment cannot be checked in from status '${appointment.status}'.`,
      });
    }

    if (
      !appointment.qrTokenHash ||
      !appointment.qrTokenExpiresAt ||
      appointment.qrTokenExpiresAt <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "QR verification token is missing or expired.",
      });
    }

    const incomingHash = crypto
      .createHash("sha256")
      .update(String(token).trim())
      .digest("hex");

    const expectedBuf = Buffer.from(appointment.qrTokenHash, "hex");
    const incomingBuf = Buffer.from(incomingHash, "hex");
    const validHash =
      expectedBuf.length === incomingBuf.length &&
      crypto.timingSafeEqual(expectedBuf, incomingBuf);

    if (!validHash) {
      return res.status(400).json({
        success: false,
        message: "Invalid QR verification token.",
      });
    }

    // Atomically consume token and advance status to checked-in
    const updated = await Appointment.findOneAndUpdate(
      {
        _id: appointment._id,
        status: "booked",
        qrTokenHash: appointment.qrTokenHash,
      },
      {
        $set: { status: "checked-in" },
        $unset: { qrTokenHash: "", qrTokenExpiresAt: "" },
        $push: {
          statusHistory: {
            status: "checked-in",
            timestamp: new Date(),
            changedBy: req.user.id,
          },
        },
      },
      { new: true, runValidators: true }
    )
      .select("-statusHistory.changedBy")
      .populate("patientId", "name phone")
      .populate("doctorId", "name specialization");

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "QR token was already consumed or appointment status changed.",
      });
    }

    emitToUser(appointment.patientId, "appointment:status-changed", updated);
    emitToDoctor(appointment.doctorId, "appointment:status-changed", updated);
    emitToDoctor(appointment.doctorId, "queue:updated", {
      doctorId: appointment.doctorId,
    });

    createAndEmitNotification({
      userId: appointment.patientId,
      type: "status_updated",
      title: "Checked In via QR",
      message: `You have been checked in for appointment #${updated.appointmentNo}.`,
      relatedAppointmentId: updated._id,
    });

    return res.status(200).json({
      success: true,
      message: "Patient checked in successfully via QR.",
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  bookAppointment,
  getMyAppointments,
  getDoctorAppointments,
  cancelAppointment,
  rescheduleAppointment,
  getWaitingRoomStatus,
  downloadAppointmentPass,
  verifyQrCheckIn,
  updateAppointmentStatus,
};
