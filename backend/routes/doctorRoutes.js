const express = require("express");
const {
  getDoctors,
  getDoctorSlots,
  updateDoctorAvailability,
} = require("../controllers/doctorController");
const authGuard = require("../middleware/authGuard");
const authorize = require("../middleware/authorize");

const router = express.Router();

router.get("/", getDoctors);
router.get("/:id/slots", getDoctorSlots);
router.patch("/:id", authGuard, authorize("doctor"), updateDoctorAvailability);

module.exports = router;
