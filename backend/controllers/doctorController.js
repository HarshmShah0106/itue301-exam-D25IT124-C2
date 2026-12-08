const mongoose = require("mongoose");
const cache = require("../config/cache");
const Doctor = require("../models/Doctor");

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
  updateDoctorAvailability,
};
