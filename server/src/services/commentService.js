import Comment from '../models/Comment.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import AppError from '../utils/AppError.js';
import { assertProjectRole } from '../utils/projectPermissions.js';
import { recordActivity } from './activityService.js';
import { createAndEmitNotifications } from './notificationService.js';

export async function addComment(taskId, content, userId) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project);
  if (!project) {
    throw new AppError('Parent project not found.', 404);
  }

  assertProjectRole(project, userId, ['owner', 'manager', 'member']);

  const comment = await Comment.create({
    task: task._id,
    project: project._id,
    author: userId,
    content,
  });

  await recordActivity({
    project: project._id,
    task: task._id,
    actor: userId,
    action: 'comment_added',
    summary: `Commented on task "${task.title}"`,
    metadata: { commentId: comment._id },
  });

  await createAndEmitNotifications({
    recipients: [task.assignee, task.createdBy],
    actorId: userId,
    type: 'comment_added',
    title: 'New comment on task',
    message: `New comment added on "${task.title}".`,
    projectId: project._id,
    taskId: task._id,
  });

  return comment.populate('author', 'name email avatarUrl');
}

export async function listTaskComments(
  taskId,
  userId,
  { page = 1, limit = 20 } = {}
) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project);
  if (!project) {
    throw new AppError('Parent project not found.', 404);
  }

  assertProjectRole(project, userId);

  const skip = (page - 1) * limit;
  const [comments, total] = await Promise.all([
    Comment.find({ task: task._id })
      .populate('author', 'name email avatarUrl')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit),
    Comment.countDocuments({ task: task._id }),
  ]);

  return {
    comments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function updateComment(commentId, content, userId) {
  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new AppError('Comment not found.', 404);
  }

  const project = await Project.findById(comment.project);
  if (!project) {
    throw new AppError('Parent project not found.', 404);
  }

  assertProjectRole(project, userId, ['owner', 'manager', 'member']);

  if (comment.author.toString() !== userId.toString()) {
    throw new AppError('You can only edit your own comments.', 403);
  }

  comment.content = content;
  comment.isEdited = true;
  await comment.save();

  return comment.populate('author', 'name email avatarUrl');
}

export async function deleteComment(commentId, userId) {
  const comment = await Comment.findById(commentId);
  if (!comment) {
    throw new AppError('Comment not found.', 404);
  }

  const project = await Project.findById(comment.project);
  if (!project) {
    throw new AppError('Parent project not found.', 404);
  }

  const projectRole = assertProjectRole(project, userId);
  const isAuthor = comment.author.toString() === userId.toString();
  const targetIsOwner = project.owner.toString() === comment.author.toString();
  const canModerate =
    projectRole === 'owner' || (projectRole === 'manager' && !targetIsOwner);

  if (!isAuthor && !canModerate) {
    throw new AppError(
      'You do not have permission to delete this comment.',
      403
    );
  }

  await Comment.deleteOne({ _id: comment._id });

  await recordActivity({
    project: project._id,
    task: comment.task,
    actor: userId,
    action: 'comment_deleted',
    summary: isAuthor
      ? 'Deleted own comment'
      : 'Moderated and deleted a task comment',
    metadata: { commentId: comment._id, moderated: !isAuthor },
  });
}
