import {
  addComment,
  deleteComment,
  listTaskComments,
  updateComment,
} from '../services/commentService.js';
import asyncHandler from '../utils/asyncHandler.js';

export const create = asyncHandler(async (req, res) => {
  const comment = await addComment(req.params.id, req.body.content, req.user._id);

  res.status(201).json({
    status: 'success',
    data: { comment },
  });
});

export const listByTask = asyncHandler(async (req, res) => {
  const result = await listTaskComments(
    req.params.id,
    req.user._id,
    req.validatedQuery
  );

  res.status(200).json({
    status: 'success',
    data: result,
  });
});

export const update = asyncHandler(async (req, res) => {
  const comment = await updateComment(
    req.params.id,
    req.body.content,
    req.user._id
  );

  res.status(200).json({
    status: 'success',
    data: { comment },
  });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteComment(req.params.id, req.user._id);

  res.status(200).json({
    status: 'success',
    message: 'Comment deleted successfully.',
  });
});
