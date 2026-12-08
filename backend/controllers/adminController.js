const mongoose = require("mongoose");
const cache = require("../config/cache");
const Appointment = require("../models/Appointment");
const Doctor = require("../models/Doctor");
const SecurityEvent = require("../models/SecurityEvent");
const User = require("../models/User");
const { recordSecurityEvent } = require("../utils/securityLogger");

const CACHE_KEY = "doctors:all";

function sanitizeCsvCell(value) {
  const str = String(value ?? "");
  const escaped = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${escaped.replace(/"/g, '""')}"`;
}

async function getAnalytics(req, res, next) {
  try {
    const [summaryAgg, visitAgg, specAgg, doctorAgg, weeklyAgg] =
      await Promise.all([
        Appointment.aggregate([
          {
            $group: {
              _id: null,
              totalAppointments: { $sum: 1 },
              completedAppointments: {
                $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
              },
              cancelledAppointments: {
                $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
              },
              bookedConsultationValue: {
                $sum: {
                  $cond: [{ $ne: ["$status", "cancelled"] }, "$fee", 0],
                },
              },
            },
          },
        ]),
        Appointment.aggregate([
          { $group: { _id: "$visitType", count: { $sum: 1 } } },
        ]),
        Appointment.aggregate([
          {
            $lookup: {
              from: "Doctor",
              localField: "doctorId",
              foreignField: "_id",
              as: "doctor",
            },
          },
          { $unwind: "$doctor" },
          {
            $group: {
              _id: "$doctor.specialization",
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
        ]),
        Appointment.aggregate([
          {
            $lookup: {
              from: "Doctor",
              localField: "doctorId",
              foreignField: "_id",
              as: "doctor",
            },
          },
          { $unwind: "$doctor" },
          {
            $group: {
              _id: "$doctor.name",
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
              },
            },
          },
          { $sort: { total: -1 } },
        ]),
        Appointment.aggregate([
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m-%d", date: "$date" },
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: -1 } },
          { $limit: 14 },
        ]),
      ]);

    const summary = summaryAgg[0] || {
      totalAppointments: 0,
      completedAppointments: 0,
      cancelledAppointments: 0,
      bookedConsultationValue: 0,
    };

    const total = summary.totalAppointments || 0;
    const completionRate =
      total > 0 ? Math.round((summary.completedAppointments / total) * 100) : 0;
    const cancellationRate =
      total > 0 ? Math.round((summary.cancelledAppointments / total) * 100) : 0;

    return res.status(200).json({
      success: true,
      data: {
        totalAppointments: total,
        completedAppointments: summary.completedAppointments,
        cancelledAppointments: summary.cancelledAppointments,
        completionRate,
        cancellationRate,
        bookedConsultationValue: summary.bookedConsultationValue,
        visitTypeDistribution: visitAgg.map((v) => ({
          visitType: v._id,
          count: v.count,
        })),
        specializationDemand: specAgg.map((s) => ({
          specialization: s._id,
          count: s.count,
        })),
        doctorUtilization: doctorAgg.map((d) => ({
          doctorName: d._id,
          total: d.total,
          completed: d.completed,
        })),
        weeklyTrends: weeklyAgg.reverse().map((w) => ({
          date: w._id,
          count: w.count,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getDoctorsAdmin(req, res, next) {
  try {
    const doctors = await Doctor.find({})
      .populate("userId", "name email")
      .sort({ name: 1 })
      .lean();
    return res.status(200).json({ success: true, data: doctors });
  } catch (err) {
    return next(err);
  }
}

async function createDoctorAdmin(req, res, next) {
  try {
    const { name, specialization, consultationFee, isAvailable, experience } =
      req.body || {};

    const created = await Doctor.create({
      name,
      specialization,
      consultationFee: Number(consultationFee),
      isAvailable: typeof isAvailable === "boolean" ? isAvailable : true,
      experience,
    });

    cache.del(CACHE_KEY);
    return res.status(201).json({
      success: true,
      message: "Doctor profile created.",
      data: created,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctorAdmin(req, res, next) {
  try {
    const { id } = req.params;
    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid doctor ID." });
    }

    const allowedFields = [
      "name",
      "specialization",
      "consultationFee",
      "isAvailable",
      "availability",
      "experience",
    ];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updated = await Doctor.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor not found." });
    }

    cache.del(CACHE_KEY);
    return res.status(200).json({
      success: true,
      message: "Doctor profile updated.",
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function getPatientsAdmin(req, res, next) {
  try {
    const search = String(req.query.search || "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

    const query = { role: "patient" };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const [patients, total] = await Promise.all([
      User.find(query, "_id name email phone isActive createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        items: patients,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updatePatientStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { isActive } = req.body || {};
    if (typeof isActive !== "boolean") {
      return res
        .status(400)
        .json({ success: false, message: "isActive must be a boolean." });
    }

    const updated = await User.findOneAndUpdate(
      { _id: id, role: "patient" },
      { $set: { isActive } },
      { new: true, select: "_id name email phone isActive" }
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Patient account not found." });
    }

    await recordSecurityEvent({
      userId: req.user.id,
      eventType: "ADMIN_USER_UPDATE",
      severity: "medium",
      message: `Admin set patient ${updated.email} isActive=${isActive}.`,
      req,
    });

    return res.status(200).json({
      success: true,
      message: `Patient account ${isActive ? "activated" : "deactivated"}.`,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function getAppointmentsAdmin(req, res, next) {
  try {
    const { status, doctorId, date, search } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

    const query = {};
    if (status && status !== "All") query.status = status;
    if (doctorId && doctorId !== "All" && mongoose.isValidObjectId(doctorId)) {
      query.doctorId = doctorId;
    }
    if (date) {
      query.date = new Date(`${String(date).trim()}T00:00:00.000Z`);
    }
    if (search) {
      query.appointmentNo = { $regex: String(search).trim(), $options: "i" };
    }

    const [items, total] = await Promise.all([
      Appointment.find(query)
        .sort({ date: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select("-statusHistory.changedBy -qrTokenHash -qrTokenExpiresAt")
        .populate("patientId", "name email")
        .populate("doctorId", "name specialization")
        .lean(),
      Appointment.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        items,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelAppointmentAdmin(req, res, next) {
  try {
    const { id } = req.params;
    const updated = await Appointment.findOneAndUpdate(
      { _id: id, status: "booked" },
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
      { new: true }
    )
      .select("-statusHistory.changedBy")
      .populate("patientId", "name email")
      .populate("doctorId", "name specialization");

    if (!updated) {
      return res.status(400).json({
        success: false,
        message: "Only booked appointments can be cancelled.",
      });
    }

    await recordSecurityEvent({
      userId: req.user.id,
      eventType: "ADMIN_USER_UPDATE",
      severity: "medium",
      message: `Admin cancelled appointment #${updated.appointmentNo}.`,
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled by administrator.",
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function exportAppointmentsCsv(req, res, next) {
  try {
    const query = {};
    if (req.query.from || req.query.to) {
      query.date = {};
      if (req.query.from) {
        query.date.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
      }
      if (req.query.to) {
        query.date.$lte = new Date(`${req.query.to}T23:59:59.999Z`);
      }
    }

    const rows = await Appointment.find(query)
      .sort({ date: -1 })
      .limit(1000)
      .populate("doctorId", "name specialization")
      .lean();

    const header = [
      "AppointmentNo",
      "Doctor",
      "Specialization",
      "Date",
      "TimeSlot",
      "VisitType",
      "Status",
      "FeeINR",
    ].join(",");

    const csvLines = rows.map((r) =>
      [
        sanitizeCsvCell(r.appointmentNo),
        sanitizeCsvCell(r.doctorId?.name || "Specialist"),
        sanitizeCsvCell(r.doctorId?.specialization || ""),
        sanitizeCsvCell(new Date(r.date).toISOString().slice(0, 10)),
        sanitizeCsvCell(r.timeSlot),
        sanitizeCsvCell(r.visitType),
        sanitizeCsvCell(r.status),
        sanitizeCsvCell(r.fee),
      ].join(",")
    );

    await recordSecurityEvent({
      userId: req.user.id,
      eventType: "ADMIN_EXPORT",
      severity: "low",
      message: `Admin exported ${rows.length} de-identified appointment records to CSV.`,
      req,
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="medislot-appointments-report.csv"'
    );
    return res.status(200).send([header, ...csvLines].join("\n"));
  } catch (err) {
    return next(err);
  }
}

async function getSecurityEventsAdmin(req, res, next) {
  try {
    const { severity, search, from, to } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));

    const query = {};
    if (severity && severity !== "All") query.severity = severity;
    if (search) {
      query.$or = [
        { eventType: { $regex: String(search).trim(), $options: "i" } },
        { message: { $regex: String(search).trim(), $options: "i" } },
      ];
    }
    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) query.createdAt.$lte = new Date(`${to}T23:59:59.999Z`);
    }

    const [items, total, summaryAgg] = await Promise.all([
      SecurityEvent.find(
        query,
        "eventType severity message userAgent ipMasked createdAt"
      )
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      SecurityEvent.countDocuments(query),
      SecurityEvent.aggregate([
        { $group: { _id: "$eventType", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        items,
        total,
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        summary: summaryAgg,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAnalytics,
  getDoctorsAdmin,
  createDoctorAdmin,
  updateDoctorAdmin,
  getPatientsAdmin,
  updatePatientStatus,
  getAppointmentsAdmin,
  cancelAppointmentAdmin,
  exportAppointmentsCsv,
  getSecurityEventsAdmin,
};
