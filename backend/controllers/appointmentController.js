const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const appointmentEvents = require("../events/appointmentEvents");
const {
  ALLOWED_STATUSES,
  NEXT_STATUS,
} = require("../constants/appointmentConstants");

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

    // Emit non-blocking event only after successful persistence
    appointmentEvents.emit("appointment-booked", {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: appointment.date,
      timeSlot: appointment.timeSlot,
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

    return res.status(200).json({
      success: true,
      message: "Appointment status updated successfully.",
      data: updatedAppointment,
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
  updateAppointmentStatus,
};
