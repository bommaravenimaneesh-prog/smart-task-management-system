/**
 * Shared visual configuration maps for task priorities, task statuses,
 * and project statuses so styling stays consistent across all views.
 */

export const PRIORITY_META = {
  low: {
    label: 'Low',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
  medium: {
    label: 'Medium',
    badgeClass: 'bg-sky-50 text-sky-700 ring-sky-200',
    dotClass: 'bg-sky-500',
  },
  high: {
    label: 'High',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    dotClass: 'bg-amber-500',
  },
  critical: {
    label: 'Critical',
    badgeClass: 'bg-rose-50 text-rose-700 ring-rose-200',
    dotClass: 'bg-rose-600',
  },
};

export const TASK_STATUS_META = {
  todo: {
    label: 'To Do',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    dotClass: 'bg-amber-500',
  },
  completed: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
};

export const PROJECT_STATUS_META = {
  active: {
    label: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  planning: {
    label: 'Planning',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  on_hold: {
    label: 'On Hold',
    badgeClass: 'bg-amber-50 text-amber-700 ring-amber-200',
    dotClass: 'bg-amber-500',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export function formatDeadline(dateValue) {
  if (!dateValue) return 'No deadline';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return 'Invalid date';
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isTaskOverdue(deadline, status) {
  if (!deadline || status === 'completed') return false;
  const due = new Date(deadline);
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < Date.now();
}
