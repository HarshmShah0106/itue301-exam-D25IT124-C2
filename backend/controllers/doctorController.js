const mongoose = require("mongoose");
const cache = require("../config/cache");
const { emitToAll } = require("../config/socket");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const { ALLOWED_SLOTS } = require("../constants/appointmentConstants");
const {
  getClinicTimeHHMM,
  getClinicTodayString,
  isRealCalendarDate,
} = require("../utils/dateUtils");

const CACHE_KEY = "doctors:all";

async function getDoctors(req, res, next) {
  try {
    const cachedDoctors = cache.get(CACHE_KEY);

    if (cachedDoctors !== undefined) {
      res.setHeader("X-Cache", "HIT");
      return res.status(200).json({
        success: true,
        message: "Doctors retrieved successfully",
        data: cachedDoctors,
      });
    }

    const doctors = await Doctor.find(
      {},
      "_id name specialization consultationFee isAvailable availability experience"
    )
      .sort({ name: 1 })
      .lean();

    cache.set(CACHE_KEY, doctors);
    res.setHeader("X-Cache", "MISS");

    return res.status(200).json({
      success: true,
      message: "Doctors retrieved successfully",
      data: doctors,
    });
  } catch (err) {
    return next(err);
  }
}

async function getDoctorSlots(req, res, next) {
  try {
    const { id } = req.params;
    const { date } = req.query;

    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID.",
      });
    }

    if (!date || !isRealCalendarDate(String(date))) {
      return res.status(400).json({
        success: false,
        message: "Valid date query parameter (YYYY-MM-DD) is required.",
      });
    }

    const doctor = await Doctor.findById(
      id,
      "_id name specialization isAvailable"
    ).lean();

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found.",
      });
    }

    const dateStr = String(date).trim();
    const normalizedDate = new Date(`${dateStr}T00:00:00.000Z`);
    const clinicToday = getClinicTodayString();
    const currentTime = getClinicTimeHHMM();

    // Query only timeSlot — never expose patient identities
    const occupiedAppointments = await Appointment.find(
      {
        doctorId: id,
        date: normalizedDate,
        status: { $ne: "cancelled" },
      },
      "timeSlot"
    ).lean();

    const bookedSlots = new Set(occupiedAppointments.map((a) => a.timeSlot));

    const slots = ALLOWED_SLOTS.map((timeSlot) => {
      if (!doctor.isAvailable) {
        return {
          timeSlot,
          isAvailable: false,
          availabilityReason: "Unavailable",
        };
      }
      if (dateStr < clinicToday) {
        return {
          timeSlot,
          isAvailable: false,
          availabilityReason: "Expired",
        };
      }
      if (dateStr === clinicToday && timeSlot <= currentTime) {
        return {
          timeSlot,
          isAvailable: false,
          availabilityReason: "Expired",
        };
      }
      if (bookedSlots.has(timeSlot)) {
        return {
          timeSlot,
          isAvailable: false,
          availabilityReason: "Booked",
        };
      }
      return {
        timeSlot,
        isAvailable: true,
        availabilityReason: null,
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        doctorId: doctor._id,
        date: dateStr,
        doctorAvailable: doctor.isAvailable,
        slots,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctorAvailability(req, res, next) {
  try {
    const { id } = req.params;

    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID",
      });
    }

    if (typeof req.body?.isAvailable !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isAvailable must be a boolean value",
      });
    }

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      id,
      { isAvailable: req.body.isAvailable },
      {
        new: true,
        runValidators: true,
        select: "_id name specialization consultationFee isAvailable",
      }
    );

    if (!updatedDoctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor not found",
      });
    }

    // Invalidate doctor-list cache only after a successful DB update
    cache.del(CACHE_KEY);
    emitToAll("doctor:availability-changed", {
      doctorId: updatedDoctor._id,
      isAvailable: updatedDoctor.isAvailable,
    });

    return res.status(200).json({
      success: true,
      message: "Doctor availability updated",
      data: updatedDoctor,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDoctors,
  getDoctorSlots,
  updateDoctorAvailability,
};
