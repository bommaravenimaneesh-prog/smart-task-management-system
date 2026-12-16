import {
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTask,
} from '../services/taskService.js';
import asyncHandler from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const task = await createTask(req.params.projectId, req.body, req.user._id);

  res.status(201).json({
    status: 'success',
    data: { task },
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await listTasks(req.validatedQuery, req.user._id);

  res.status(200).json({
    status: 'success',
    data: result,
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const task = await getTaskById(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    data: { task },
  });
});

export const update = asyncHandler(async (req, res) => {
  const task = await updateTask(req.params.id, req.body, req.user._id);

  res.status(200).json({
    status: 'success',
    data: { task },
  });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteTask(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    message: 'Task deleted successfully.',
  });
});
