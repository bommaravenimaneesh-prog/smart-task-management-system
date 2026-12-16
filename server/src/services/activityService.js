import ActivityLog from '../models/ActivityLog.js';
import Project from '../models/Project.js';
import AppError from '../utils/AppError.js';
import { assertProjectRole } from '../utils/projectPermissions.js';

/**
 * Persists an immutable backend-generated audit trail entry.
 */
export async function recordActivity({
  project,
  task = null,
  actor,
  action,
  summary,
  metadata = {},
}) {
  return ActivityLog.create({
    project,
    task,
    actor,
    action,
    summary,
    metadata,
  });
}

/**
 * Lists paginated activity logs for a project after verifying project membership.
 */
export async function getProjectActivity(
  projectId,
  userId,
  { page = 1, limit = 20 } = {}
) {
  const project = await Project.findById(projectId);
  if (!project) {
    throw new AppError('Project not found.', 404);
  }

  assertProjectRole(project, userId);

  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    ActivityLog.find({ project: projectId })
      .populate('actor', 'name email avatarUrl')
      .populate('task', 'title status priority')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ActivityLog.countDocuments({ project: projectId }),
  ]);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
