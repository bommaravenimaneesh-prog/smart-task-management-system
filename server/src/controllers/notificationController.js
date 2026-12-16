import {
  deleteUserNotification,
  getUnreadNotificationCount,
  listUserNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '../services/notificationService.js';
import asyncHandler from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => {
  const result = await listUserNotifications(req.user._id, req.validatedQuery);

  res.status(200).json({
    status: 'success',
    data: result,
  });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await getUnreadNotificationCount(req.user._id);

  res.status(200).json({
    status: 'success',
    data: { unreadCount: count },
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await markNotificationAsRead(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    data: { notification },
  });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const modifiedCount = await markAllNotificationsAsRead(req.user._id);

  res.status(200).json({
    status: 'success',
    data: { modifiedCount },
  });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteUserNotification(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    message: 'Notification deleted successfully.',
  });
});
