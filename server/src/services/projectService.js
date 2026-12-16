import ActivityLog from '../models/ActivityLog.js';
import Comment from '../models/Comment.js';
import Notification from '../models/Notification.js';
import Project from '../models/Project.js';
import Task from '../models/Task.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { assertProjectRole } from '../utils/projectPermissions.js';
import { recordActivity } from './activityService.js';
import { createAndEmitNotifications } from './notificationService.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function loadProjectOrThrow(projectId) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }
  return project;
}

export async function createProject({ name, description, status, dueDate }, ownerId) {
  const project = await Project.create({
    name,
    description: description ?? '',
    status: status ?? 'active',
    dueDate: dueDate ?? null,
    owner: ownerId,
    members: [{ user: ownerId, role: 'owner' }],
  });

  await recordActivity({
    project: project._id,
    actor: ownerId,
    action: 'project_created',
    summary: `Created project "${project.name}"`,
    metadata: { status: project.status },
  });

  return project.populate([
    { path: 'owner', select: 'name email avatarUrl' },
    { path: 'members.user', select: 'name email avatarUrl role' },
  ]);
}

export async function listUserProjects(
  userId,
  { status, search, page = 1, limit = 20 } = {}
) {
  const filter = {
    $or: [{ owner: userId }, { 'members.user': userId }],
  };

  if (status) {
    filter.status = status;
  }

  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: 'i' };
  }

  const skip = (page - 1) * limit;
  const [projects, total] = await Promise.all([
    Project.find(filter)
      .populate('owner', 'name email avatarUrl')
      .populate('members.user', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Project.countDocuments(filter),
  ]);

  return {
    projects,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getProjectById(projectId, userId) {
  const project = await Project.findById(projectId)
    .populate('owner', 'name email avatarUrl')
    .populate('members.user', 'name email avatarUrl');

  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  const projectRole = assertProjectRole(project, userId);

  return { project, projectRole };
}

export async function updateProject(projectId, updates, userId) {
  const project = await loadProjectOrThrow(projectId);
  assertProjectRole(project, userId, ['owner', 'manager']);

  const changedFields = [];
  for (const field of ['name', 'description', 'status', 'dueDate']) {
    if (updates[field] !== undefined) {
      project[field] = updates[field];
      changedFields.push(field);
    }
  }

  await project.save();

  await recordActivity({
    project: project._id,
    actor: userId,
    action: 'project_updated',
    summary: `Updated project "${project.name}"`,
    metadata: { changedFields },
  });

  if (
    changedFields.some((field) =>
      ['name', 'status', 'dueDate'].includes(field)
    )
  ) {
    await createAndEmitNotifications({
      recipients: [project.owner, ...project.members.map((m) => m.user)],
      actorId: userId,
      type: 'project_updated',
      title: 'Project updated',
      message: `Project "${project.name}" was updated (${changedFields.join(', ')}).`,
      projectId: project._id,
    });
  }

  return project.populate([
    { path: 'owner', select: 'name email avatarUrl' },
    { path: 'members.user', select: 'name email avatarUrl' },
  ]);
}

export async function deleteProject(projectId, userId) {
  const project = await loadProjectOrThrow(projectId);
  assertProjectRole(project, userId, ['owner']);

  // Cascade delete project-scoped records to avoid orphaned references
  await Promise.all([
    Comment.deleteMany({ project: project._id }),
    Task.deleteMany({ project: project._id }),
    ActivityLog.deleteMany({ project: project._id }),
    Notification.deleteMany({ project: project._id }),
  ]);

  await Project.deleteOne({ _id: project._id });
}

export async function addProjectMember(
  projectId,
  { userId, email, role = 'member' },
  actingUserId
) {
  const project = await loadProjectOrThrow(projectId);
  const actingRole = assertProjectRole(project, actingUserId, ['owner', 'manager']);

  if (actingRole === 'manager' && role === 'manager') {
    throw new AppError('Only project owners can add managers.', 403);
  }

  const targetUser = userId
    ? await User.findById(userId)
    : await User.findOne({ email: email.toLowerCase().trim() });

  if (!targetUser || !targetUser.isActive) {
    throw new AppError('Target user not found or inactive.', 404);
  }

  const targetIdStr = targetUser._id.toString();
  const alreadyMember =
    project.owner.toString() === targetIdStr ||
    project.members.some((member) => member.user.toString() === targetIdStr);

  if (alreadyMember) {
    throw new AppError('User is already a member of this project.', 409);
  }

  project.members.push({ user: targetUser._id, role });
  await project.save();

  await recordActivity({
    project: project._id,
    actor: actingUserId,
    action: 'member_added',
    summary: `Added ${targetUser.name} as ${role}`,
    metadata: { memberId: targetUser._id, role },
  });

  await createAndEmitNotifications({
    recipients: [targetUser._id],
    actorId: actingUserId,
    type: 'project_invited',
    title: 'Added to project',
    message: `You were added to project "${project.name}" as ${role}.`,
    projectId: project._id,
  });

  return project.populate([
    { path: 'owner', select: 'name email avatarUrl' },
    { path: 'members.user', select: 'name email avatarUrl' },
  ]);
}

export async function removeProjectMember(projectId, targetUserId, actingUserId) {
  const project = await loadProjectOrThrow(projectId);
  const actingRole = assertProjectRole(project, actingUserId, ['owner', 'manager']);

  if (project.owner.toString() === targetUserId) {
    throw new AppError('The project owner cannot be removed.', 400);
  }

  const memberIndex = project.members.findIndex(
    (member) => member.user.toString() === targetUserId
  );

  if (memberIndex === -1) {
    throw new AppError('User is not a member of this project.', 404);
  }

  const targetRole = project.members[memberIndex].role;
  if (actingRole === 'manager' && targetRole === 'manager') {
    throw new AppError('Managers cannot remove other managers.', 403);
  }

  project.members.splice(memberIndex, 1);
  await project.save();

  // Clear task assignments belonging to the removed member within this project
  await Task.updateMany(
    { project: project._id, assignee: targetUserId },
    { $set: { assignee: null } }
  );

  await recordActivity({
    project: project._id,
    actor: actingUserId,
    action: 'member_removed',
    summary: `Removed project member (${targetRole})`,
    metadata: { removedUserId: targetUserId, previousRole: targetRole },
  });

  await createAndEmitNotifications({
    recipients: [targetUserId],
    actorId: actingUserId,
    type: 'project_removed',
    title: 'Removed from project',
    message: `You were removed from project "${project.name}".`,
    projectId: project._id,
  });

  return project.populate([
    { path: 'owner', select: 'name email avatarUrl' },
    { path: 'members.user', select: 'name email avatarUrl' },
  ]);
}

export async function changeProjectMemberRole(
  projectId,
  targetUserId,
  newRole,
  actingUserId
) {
  const project = await loadProjectOrThrow(projectId);
  assertProjectRole(project, actingUserId, ['owner']);

  if (project.owner.toString() === targetUserId) {
    throw new AppError('Cannot change the role of the project owner.', 400);
  }

  const membership = project.members.find(
    (member) => member.user.toString() === targetUserId
  );

  if (!membership) {
    throw new AppError('User is not a member of this project.', 404);
  }

  const previousRole = membership.role;
  membership.role = newRole;
  await project.save();

  await recordActivity({
    project: project._id,
    actor: actingUserId,
    action: 'member_role_changed',
    summary: `Changed member role from ${previousRole} to ${newRole}`,
    metadata: { memberId: targetUserId, previousRole, newRole },
  });

  return project.populate([
    { path: 'owner', select: 'name email avatarUrl' },
    { path: 'members.user', select: 'name email avatarUrl' },
  ]);
}
