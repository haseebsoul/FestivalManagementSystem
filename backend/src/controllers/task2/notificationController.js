import {
  listTask2Notifications,
  markAllTask2NotificationsRead,
  markTask2NotificationRead
} from "../../services/task2/notificationService.js";

export async function list(req, res, next) {
  try {
    res.json({
      success: true,
      data: await listTask2Notifications(req.user._id, {
        page: req.query.page,
        limit: req.query.limit,
        unreadOnly: req.query.unreadOnly
      })
    });
  } catch (error) { next(error); }
}

export async function markRead(req, res, next) {
  try {
    const data = await markTask2NotificationRead(req.user._id, req.params.notificationId);
    res.json({ success: true, message: "Notification marked as read.", data });
  } catch (error) { next(error); }
}

export async function markAllRead(req, res, next) {
  try {
    const data = await markAllTask2NotificationsRead(req.user._id);
    res.json({ success: true, message: "Notifications marked as read.", data });
  } catch (error) { next(error); }
}
