import {
  changeUserPassword,
  getUserProfile,
  listAllUsers,
  updateUserProfile,
  updateUserRole,
} from '../services/userService.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getMe = asyncHandler(async (req, res) => {
  const user = await getUserProfile(req.user._id);

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user._id, req.body);

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

export const updateMyPassword = asyncHandler(async (req, res) => {
  await changeUserPassword(req.user._id, req.body);

  res.status(200).json({
    status: 'success',
    message: 'Password updated successfully.',
  });
});

export const getUsers = asyncHandler(async (_req, res) => {
  const users = await listAllUsers();

  res.status(200).json({
    status: 'success',
    data: { users },
  });
});

export const getUser = asyncHandler(async (req, res) => {
  const user = await getUserProfile(req.params.id);

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

export const changeUserRole = asyncHandler(async (req, res) => {
  const user = await updateUserRole(
    req.params.id,
    req.body.role,
    req.user._id.toString()
  );

  res.status(200).json({
    status: 'success',
    data: { user },
  });
});
