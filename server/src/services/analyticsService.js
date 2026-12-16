import Project from '../models/Project.js';
import Task from '../models/Task.js';
import AppError from '../utils/AppError.js';
import { assertProjectRole } from '../utils/projectPermissions.js';

const STATUS_LABELS = [
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

const PRIORITY_LABELS = [
  { key: 'low', label: 'Low' },
  { key: 'medium', label: 'Medium' },
  { key: 'high', label: 'High' },
  { key: 'critical', label: 'Critical' },
];

function parseDateBoundary(value, endOfDay = false) {
  if (!value) return null;
  const date = new Date(value);
  if (endOfDay && value.length === 10) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
}

/**
 * Computes database-driven task and project analytics using MongoDB aggregation pipelines,
 * strictly scoped to projects the authenticated user belongs to.
 */
export async function getAnalyticsOverview(query = {}, userId) {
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

  const totalProjects = accessibleProjectIds.length;

  if (totalProjects === 0) {
    return {
      summary: {
        totalProjects: 0,
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        todoTasks: 0,
        inProgressTasks: 0,
        overdueTasks: 0,
        completionRate: 0,
      },
      onTimeVsLate: {
        onTime: 0,
        late: 0,
        rate: null,
      },
      statusDistribution: [],
      priorityDistribution: [],
      completionTrends: [],
    };
  }

  const matchStage = {
    project: { $in: accessibleProjectIds },
  };

  if (query.status) {
    matchStage.status = query.status;
  }

  if (query.priority) {
    matchStage.priority = query.priority;
  }

  const startDate = parseDateBoundary(query.startDate, false);
  const endDate = parseDateBoundary(query.endDate, true);
  if (startDate || endDate) {
    matchStage.createdAt = {};
    if (startDate) matchStage.createdAt.$gte = startDate;
    if (endDate) matchStage.createdAt.$lte = endDate;
  }

  const now = new Date();

  const [aggregated] = await Task.aggregate([
    { $match: matchStage },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalTasks: { $sum: 1 },
              todoTasks: {
                $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] },
              },
              inProgressTasks: {
                $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] },
              },
              completedTasks: {
                $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
              },
              overdueTasks: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ['$status', 'completed'] },
                        { $ne: ['$deadline', null] },
                        { $lt: ['$deadline', now] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              onTimeCompletedTasks: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$status', 'completed'] },
                        { $ne: ['$deadline', null] },
                        { $ne: ['$completedAt', null] },
                        { $lte: ['$completedAt', '$deadline'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              lateCompletedTasks: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$status', 'completed'] },
                        { $ne: ['$deadline', null] },
                        { $ne: ['$completedAt', null] },
                        { $gt: ['$completedAt', '$deadline'] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
        ],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        completionTrends: [
          {
            $match: {
              status: 'completed',
              completedAt: { $ne: null },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: { format: '%Y-%m-%d', date: '$completedAt' },
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              date: '$_id',
              label: '$_id',
              count: 1,
            },
          },
        ],
      },
    },
  ]);

  const rawSummary = aggregated?.summary?.[0] || {
    totalTasks: 0,
    todoTasks: 0,
    inProgressTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    onTimeCompletedTasks: 0,
    lateCompletedTasks: 0,
  };

  const pendingTasks = rawSummary.todoTasks + rawSummary.inProgressTasks;
  const completionRate =
    rawSummary.totalTasks > 0
      ? Math.round((rawSummary.completedTasks / rawSummary.totalTasks) * 1000) / 10
      : 0;

  const deadlineTrackedCompleted =
    rawSummary.onTimeCompletedTasks + rawSummary.lateCompletedTasks;
  const onTimeRate =
    deadlineTrackedCompleted > 0
      ? Math.round(
          (rawSummary.onTimeCompletedTasks / deadlineTrackedCompleted) * 1000
        ) / 10
      : null;

  const statusMap = new Map(
    (aggregated?.byStatus || []).map((item) => [item._id, item.count])
  );
  const priorityMap = new Map(
    (aggregated?.byPriority || []).map((item) => [item._id, item.count])
  );

  return {
    summary: {
      totalProjects,
      totalTasks: rawSummary.totalTasks,
      completedTasks: rawSummary.completedTasks,
      pendingTasks,
      todoTasks: rawSummary.todoTasks,
      inProgressTasks: rawSummary.inProgressTasks,
      overdueTasks: rawSummary.overdueTasks,
      completionRate,
    },
    onTimeVsLate: {
      onTime: rawSummary.onTimeCompletedTasks,
      late: rawSummary.lateCompletedTasks,
      rate: onTimeRate,
    },
    statusDistribution:
      rawSummary.totalTasks > 0
        ? STATUS_LABELS.map(({ key, label }) => ({
            key,
            label,
            count: statusMap.get(key) || 0,
          }))
        : [],
    priorityDistribution:
      rawSummary.totalTasks > 0
        ? PRIORITY_LABELS.map(({ key, label }) => ({
            key,
            label,
            count: priorityMap.get(key) || 0,
          }))
        : [],
    completionTrends: aggregated?.completionTrends || [],
  };
}
