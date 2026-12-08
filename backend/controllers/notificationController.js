const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { emitToUser } = require("../config/socket");

async function createAndEmitNotification({
  userId,
  type,
  title,
  message,
  relatedAppointmentId,
}) {
  try {
    const notification = await Notification.create({
      userId,
      type,
      title,
      message,
      ...(relatedAppointmentId ? { relatedAppointmentId } : {}),
    });
    emitToUser(userId, "notification:new", notification);
    return notification;
  } catch (err) {
    console.error("[NotificationError]", err.message);
    return null;
  }
}

async function getMyNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user.id })
        .sort({ createdAt: -1 })
        .limit(30)
        .lean(),
      Notification.countDocuments({ userId: req.user.id, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!/^[a-fA-F0-9]{24}$/.test(id) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID.",
      });
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { userId: req.user.id, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAndEmitNotification,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
