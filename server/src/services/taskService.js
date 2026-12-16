import Comment from '../models/Comment.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { assertProjectRole, isProjectMember } from '../utils/projectPermissions.js';
import { recordActivity } from './activityService.js';
import { createAndEmitNotifications } from './notificationService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function loadTaskWithProjectAccess(taskId, userId, allowedRoles = null) {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  const project = await Project.findById(task.project);
  if (!project) {
    throw new AppError('Parent project not found.', 404);
  }

  const projectRole = assertProjectRole(project, userId, allowedRoles);
  return { task, project, projectRole };
}

async function validateAssigneeInProject(project, assigneeId) {
  if (assigneeId === null || assigneeId === undefined) {
    return null;
  }

  const user = await User.findById(assigneeId);
  if (!user || !user.isActive) {
    throw new AppError('Assignee user not found or inactive.', 404);
  }

  if (!isProjectMember(project, user._id)) {
    throw new AppError('Assignee must be an active member of this project.', 400);
  }

  return user._id;
}

function assertMemberCanModifyTask(projectRole, task, userId, updates) {
  if (projectRole === 'owner' || projectRole === 'manager') {
    return;
  }

  const userIdStr = userId.toString();
  const isAssignedToUser = task.assignee && task.assignee.toString() === userIdStr;
  const isCreatorWorkingOwnTask =
    task.createdBy.toString() === userIdStr &&
    (!task.assignee || task.assignee.toString() === userIdStr);

  if (!isAssignedToUser && !isCreatorWorkingOwnTask) {
    throw new AppError(
      'Members can only modify tasks assigned to them.',
      403
    );
  }

  if (
    updates.assignee !== undefined &&
    updates.assignee !== null &&
    updates.assignee.toString() !== userIdStr
  ) {
    throw new AppError(
      'Only project owners or managers can assign tasks to other members.',
      403
    );
  }
}

export async function createTask(projectId, payload, userId) {
  const targetProjectId = projectId || payload.projectId;
  if (!targetProjectId) {
    throw new AppError('Project ID is required to create a task.', 400);
  }

  const project = await Project.findById(targetProjectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  const projectRole = assertProjectRole(project, userId, [
    'owner',
    'manager',
    'member',
  ]);

  if (
    projectRole === 'member' &&
    payload.assignee &&
    payload.assignee.toString() !== userId.toString()
  ) {
    throw new AppError(
      'Only project owners or managers can assign tasks to other members.',
      403
    );
  }

  const validAssignee = await validateAssigneeInProject(project, payload.assignee);
  const status = payload.status ?? 'todo';
  const position =
    payload.position !== undefined
      ? payload.position
      : await Task.countDocuments({ project: project._id, status });

  const task = await Task.create({
    title: payload.title,
    description: payload.description ?? '',
    project: project._id,
    status,
    priority: payload.priority ?? 'medium',
    deadline: payload.deadline ?? null,
    completedAt: status === 'completed' ? new Date() : null,
    assignee: validAssignee,
    createdBy: userId,
    position,
    tags: payload.tags ?? [],
  });

  await recordActivity({
    project: project._id,
    task: task._id,
    actor: userId,
    action: 'task_created',
    summary: `Created task "${task.title}"`,
    metadata: { status: task.status, priority: task.priority },
  });

  if (validAssignee) {
    await recordActivity({
      project: project._id,
      task: task._id,
      actor: userId,
      action: 'task_assigned',
      summary: `Assigned task "${task.title}"`,
      metadata: { assignee: validAssignee },
    });

    await createAndEmitNotifications({
      recipients: [validAssignee],
      actorId: userId,
      type: 'task_assigned',
      title: 'New task assigned',
      message: `You were assigned to "${task.title}" in ${project.name}.`,
      projectId: project._id,
      taskId: task._id,
    });
  }

  return task.populate([
    { path: 'project', select: 'name status' },
    { path: 'assignee', select: 'name email avatarUrl' },
    { path: 'createdBy', select: 'name email avatarUrl' },
  ]);
}

export async function listTasks(query, userId) {
  let accessibleProjectIds;

  if (query.project) {
    const project = await Project.findById(query.project);
    if (!project) {
      throw new AppError('Project not found.', 404);
    }
    assertProjectRole(project, userId);
    accessibleProjectIds = [project._id];
  } else {
    const projects = await Project.find({
      $or: [{ owner: userId }, { 'members.user': userId }],
    }).select('_id');
    accessibleProjectIds = projects.map((p) => p._id);
  }

  const filter = {
    project: { $in: accessibleProjectIds },
  };

  if (query.status) {
    filter.status = query.status;
  }

  if (query.priority) {
    filter.priority = query.priority;
  }

  if (query.assignee) {
    filter.assignee = query.assignee === 'unassigned' ? null : query.assignee;
  }

  const now = new Date();
  const overdue =
    typeof query.overdue === 'string'
      ? query.overdue === 'true'
      : query.overdue;

  if (overdue === true) {
    if (query.status === 'completed') {
      return {
        tasks: [],
        pagination: {
          page: query.page || 1,
          limit: Math.min(query.limit || 20, 100),
          total: 0,
          totalPages: 1,
        },
      };
    }

    filter.deadline = { $lt: now };
    if (!query.status) {
      filter.status = { $ne: 'completed' };
    }
  } else if (overdue === false) {
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [
          { status: 'completed' },
          { deadline: null },
          { deadline: { $gte: now } },
        ],
      },
    ];
  }

  if (query.deadlineFrom || query.deadlineTo) {
    filter.deadline = filter.deadline || {};
    if (query.deadlineFrom) {
      filter.deadline.$gte = new Date(query.deadlineFrom);
    }
    if (query.deadlineTo) {
      filter.deadline.$lte = new Date(query.deadlineTo);
    }
  }

  if (query.search) {
    filter.title = { $regex: escapeRegex(query.search), $options: 'i' };
  }

  const allowedSortFields = [
    'createdAt',
    'updatedAt',
    'title',
    'status',
    'priority',
    'deadline',
    'position',
  ];
  const sortField = allowedSortFields.includes(query.sortBy)
    ? query.sortBy
    : 'createdAt';
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const page = query.page || 1;
  const limit = Math.min(query.limit || 20, 100);
  const skip = (page - 1) * limit;

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('project', 'name status')
      .populate('assignee', 'name email avatarUrl')
      .populate('createdBy', 'name email avatarUrl')
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit),
    Task.countDocuments(filter),
  ]);

  return {
    tasks,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getTaskById(taskId, userId) {
  const { task } = await loadTaskWithProjectAccess(taskId, userId);

  return task.populate([
    { path: 'project', select: 'name status' },
    { path: 'assignee', select: 'name email avatarUrl' },
    { path: 'createdBy', select: 'name email avatarUrl' },
  ]);
}

export async function updateTask(taskId, updates, userId) {
  const { task, project, projectRole } = await loadTaskWithProjectAccess(
    taskId,
    userId,
    ['owner', 'manager', 'member']
  );

  assertMemberCanModifyTask(projectRole, task, userId, updates);

  const previousStatus = task.status;
  const previousAssignee = task.assignee ? task.assignee.toString() : null;
  const previousDeadline = task.deadline ? task.deadline.getTime() : null;
  const changedFields = [];

  if (updates.assignee !== undefined) {
    const validAssignee = await validateAssigneeInProject(project, updates.assignee);
    task.assignee = validAssignee;
    changedFields.push('assignee');
  }

  for (const field of ['title', 'description', 'priority', 'deadline', 'position', 'tags']) {
    if (updates[field] !== undefined) {
      task[field] = updates[field];
      changedFields.push(field);
    }
  }

  if (updates.status !== undefined) {
    task.status = updates.status;
    if (updates.status === 'completed' && previousStatus !== 'completed') {
      task.completedAt = new Date();
    } else if (updates.status !== 'completed') {
      task.completedAt = null;
    }
    changedFields.push('status');
  }

  await task.save();

  if (updates.status !== undefined && updates.status !== previousStatus) {
    await recordActivity({
      project: project._id,
      task: task._id,
      actor: userId,
      action: 'task_status_changed',
      summary: `Moved task "${task.title}" from ${previousStatus} to ${task.status}`,
      metadata: { from: previousStatus, to: task.status },
    });
  }

  const nextAssignee = task.assignee ? task.assignee.toString() : null;
  const newlyAssigned =
    updates.assignee !== undefined && nextAssignee && nextAssignee !== previousAssignee;

  if (updates.assignee !== undefined && nextAssignee !== previousAssignee) {
    await recordActivity({
      project: project._id,
      task: task._id,
      actor: userId,
      action: 'task_assigned',
      summary: nextAssignee
        ? `Assigned task "${task.title}"`
        : `Unassigned task "${task.title}"`,
      metadata: { previousAssignee, assignee: nextAssignee },
    });

    if (newlyAssigned) {
      await createAndEmitNotifications({
        recipients: [nextAssignee],
        actorId: userId,
        type: 'task_assigned',
        title: 'Task assigned to you',
        message: `You were assigned to "${task.title}" in ${project.name}.`,
        projectId: project._id,
        taskId: task._id,
      });
    }
  }

  if (updates.status !== undefined && updates.status !== previousStatus) {
    const statusRecipients = [task.assignee, task.createdBy].filter(
      (id) => id && (!newlyAssigned || id.toString() !== nextAssignee)
    );
    await createAndEmitNotifications({
      recipients: statusRecipients,
      actorId: userId,
      type: 'task_status_changed',
      title: 'Task status updated',
      message: `"${task.title}" moved from ${previousStatus} to ${task.status}.`,
      projectId: project._id,
      taskId: task._id,
    });
  }

  const nextDeadline = task.deadline ? task.deadline.getTime() : null;
  if (updates.deadline !== undefined && nextDeadline !== previousDeadline) {
    const deadlineRecipients =
      task.assignee && (!newlyAssigned || task.assignee.toString() !== nextAssignee)
        ? [task.assignee]
        : [];
    await createAndEmitNotifications({
      recipients: deadlineRecipients,
      actorId: userId,
      type: 'task_deadline_updated',
      title: 'Task deadline updated',
      message: nextDeadline
        ? `Deadline for "${task.title}" was updated.`
        : `Deadline for "${task.title}" was cleared.`,
      projectId: project._id,
      taskId: task._id,
    });
  }

  const otherChanges = changedFields.filter((f) => f !== 'status' && f !== 'assignee');
  if (otherChanges.length > 0) {
    await recordActivity({
      project: project._id,
      task: task._id,
      actor: userId,
      action: 'task_updated',
      summary: `Updated task "${task.title}"`,
      metadata: { changedFields: otherChanges },
    });
  }

  return task.populate([
    { path: 'project', select: 'name status' },
    { path: 'assignee', select: 'name email avatarUrl' },
    { path: 'createdBy', select: 'name email avatarUrl' },
  ]);
}

export async function deleteTask(taskId, userId) {
  const { task, project } = await loadTaskWithProjectAccess(taskId, userId, [
    'owner',
    'manager',
  ]);

  await Comment.deleteMany({ task: task._id });
  await Task.deleteOne({ _id: task._id });

  await recordActivity({
    project: project._id,
    task: task._id,
    actor: userId,
    action: 'task_deleted',
    summary: `Deleted task "${task.title}"`,
    metadata: { title: task.title },
  });
}
