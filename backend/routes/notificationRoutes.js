const express = require("express");
const {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} = require("../controllers/notificationController");
const authGuard = require("../middleware/authGuard");

const router = express.Router();

router.get("/", authGuard, getMyNotifications);
router.patch("/read-all", authGuard, markAllNotificationsRead);
router.patch("/:id/read", authGuard, markNotificationRead);

module.exports = router;
