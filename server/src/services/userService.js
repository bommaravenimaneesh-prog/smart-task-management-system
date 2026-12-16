import bcrypt from 'bcrypt';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';

const BCRYPT_SALT_ROUNDS = 12;

export async function getUserProfile(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  return user.toJSON();
}

export async function updateUserProfile(userId, updates) {
  const allowedUpdates = {};
  if (updates.name !== undefined) {
    allowedUpdates.name = updates.name.trim();
  }
  if (updates.avatarUrl !== undefined) {
    allowedUpdates.avatarUrl = updates.avatarUrl.trim();
  }

  const updatedUser = await User.findByIdAndUpdate(userId, allowedUpdates, {
    returnDocument: 'after',
    runValidators: true,
  });

  if (!updatedUser) {
    throw new AppError('User not found.', 404);
  }

  return updatedUser.toJSON();
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const isCurrentValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 401);
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  await user.save();
}

export async function listAllUsers() {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map((user) => user.toJSON());
}

export async function updateUserRole(targetUserId, newRole, actingAdminId) {
  if (targetUserId === actingAdminId && newRole !== 'admin') {
    throw new AppError('Administrators cannot demote their own account.', 400);
  }

  const updatedUser = await User.findByIdAndUpdate(
    targetUserId,
    { role: newRole },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updatedUser) {
    throw new AppError('User not found.', 404);
  }

  return updatedUser.toJSON();
}
