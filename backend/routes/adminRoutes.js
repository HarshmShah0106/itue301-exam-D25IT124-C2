const express = require("express");
const {
  cancelAppointmentAdmin,
  createDoctorAdmin,
  exportAppointmentsCsv,
  getAnalytics,
  getAppointmentsAdmin,
  getDoctorsAdmin,
  getPatientsAdmin,
  getSecurityEventsAdmin,
  updateDoctorAdmin,
  updatePatientStatus,
} = require("../controllers/adminController");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");

const router = express.Router();

router.use(authGuard, authorize("admin"));

router.get("/analytics", getAnalytics);
router.get("/doctors", getDoctorsAdmin);
router.post("/doctors", createDoctorAdmin);
router.patch("/doctors/:id", updateDoctorAdmin);

router.get("/patients", getPatientsAdmin);
router.patch("/patients/:id/status", updatePatientStatus);

router.get("/appointments", getAppointmentsAdmin);
router.patch("/appointments/:id/cancel", cancelAppointmentAdmin);

router.get("/export/csv", exportAppointmentsCsv);
router.get("/security-events", getSecurityEventsAdmin);

module.exports = router;
