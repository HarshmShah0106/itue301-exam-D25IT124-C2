const express = require("express");
const {
  bookAppointment,
  cancelAppointment,
  downloadAppointmentPass,
  getDoctorAppointments,
  getMyAppointments,
  getWaitingRoomStatus,
  rescheduleAppointment,
  updateAppointmentStatus,
  verifyQrCheckIn,
} = require("../controllers/appointmentController");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");
const validateAppointment = require("../middleware/validateAppointment");

const router = express.Router();

router.post(
  "/",
  authGuard,
  authorize("patient"),
  validateAppointment,
  bookAppointment
);

router.get("/my", authGuard, authorize("patient"), getMyAppointments);
router.get("/doctor", authGuard, authorize("doctor"), getDoctorAppointments);
router.get(
  "/:id/waiting-room",
  authGuard,
  authorize("patient"),
  getWaitingRoomStatus
);
router.get("/:id/pass", authGuard, downloadAppointmentPass);
router.post("/verify-qr", authGuard, authorize("doctor"), verifyQrCheckIn);

router.patch("/:id/cancel", authGuard, cancelAppointment);
router.patch(
  "/:id/reschedule",
  authGuard,
  authorize("patient"),
  rescheduleAppointment
);

router.patch(
  "/:id/status",
  authGuard,
  authorize("doctor"),
  updateAppointmentStatus
);

module.exports = router;
