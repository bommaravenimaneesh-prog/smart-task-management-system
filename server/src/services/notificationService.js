import Notification from '../models/Notification.js';
import { emitToUser } from '../sockets/index.js';
import AppError from '../utils/AppError.js';

/**
 * Persists Notification documents in MongoDB first, then emits real-time
 * Socket.IO events strictly to each recipient's private user room.
 * Automatically deduplicates recipients and excludes the acting user.
 */
export async function createAndEmitNotifications({
  recipients = [],
  actorId,
  type,
  title,
  message,
  projectId = null,
  taskId = null,
}) {
  const actorStr = actorId ? actorId.toString() : null;
  const uniqueRecipientIds = [
    ...new Set(
      recipients
        .filter(Boolean)
        .map((id) => id.toString())
        .filter((id) => id !== actorStr)
    ),
  ];

  if (uniqueRecipientIds.length === 0) {
    return [];
  }

  const docs = uniqueRecipientIds.map((recipientId) => ({
    recipient: recipientId,
    actor: actorId || null,
    type,
    title,
    message,
    project: projectId,
    task: taskId,
  }));

  const created = await Notification.insertMany(docs);

  const populated = await Notification.find({
    _id: { $in: created.map((doc) => doc._id) },
  })
    .populate('actor', 'name email avatarUrl')
    .populate('project', 'name')
    .populate('task', 'title status');

  for (const notification of populated) {
    emitToUser(notification.recipient, 'notification:new', { notification });
  }

  return populated;
}

export async function listUserNotifications(
  userId,
  { unreadOnly, page = 1, limit = 20 } = {}
) {
  const filter = { recipient: userId };
  if (unreadOnly === true) {
    filter.isRead = false;
  }

  const skip = (page - 1) * limit;
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('actor', 'name email avatarUrl')
      .populate('project', 'name')
      .populate('task', 'title status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getUnreadNotificationCount(userId) {
  return Notification.countDocuments({ recipient: userId, isRead: false });
}

export async function markNotificationAsRead(notificationId, userId) {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new AppError('Notification not found.', 404);
  }

  if (notification.recipient.toString() !== userId.toString()) {
    throw new AppError('Access denied. You can only modify your own notifications.', 403);
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  const populated = await notification.populate([
    { path: 'actor', select: 'name email avatarUrl' },
    { path: 'project', select: 'name' },
    { path: 'task', select: 'title status' },
  ]);

  emitToUser(userId, 'notification:read', {
    notificationId: notification._id.toString(),
  });

  return populated;
}

export async function markAllNotificationsAsRead(userId) {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  emitToUser(userId, 'notification:all_read', {
    modifiedCount: result.modifiedCount,
  });

  return result.modifiedCount;
}

export async function deleteUserNotification(notificationId, userId) {
  const notification = await Notification.findById(notificationId);
  if (!notification) {
    throw new AppError('Notification not found.', 404);
  }

  if (notification.recipient.toString() !== userId.toString()) {
    throw new AppError('Access denied. You can only delete your own notifications.', 403);
  }

  await Notification.deleteOne({ _id: notification._id });

  emitToUser(userId, 'notification:deleted', {
    notificationId: notification._id.toString(),
  });
}
