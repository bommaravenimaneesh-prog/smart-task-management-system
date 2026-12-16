import { AlertTriangle, Calendar, FolderKanban, MessageSquare, Pencil, User } from 'lucide-react';
import {
  formatDeadline,
  isTaskOverdue,
  PRIORITY_META,
  TASK_STATUS_META,
} from '../../utils/taskStyles';
import Badge from '../common/Badge';

/**
 * Reusable task card displaying priority badge, status indicator, deadline,
 * overdue warning, assignee, project tag, and click/edit actions.
 */
function TaskCard({ task, onEdit, onSelect }) {
  const priorityMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
  const statusMeta = TASK_STATUS_META[task.status] || TASK_STATUS_META.todo;
  const overdue =
    typeof task.isOverdue === 'boolean'
      ? task.isOverdue
      : isTaskOverdue(task.deadline, task.status);

  const assigneeLabel = task.assignee?.name || task.assigneeName || 'Unassigned';
  const projectLabel = task.project?.name || task.projectName || null;

  return (
    <article className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-slate-300 hover:shadow-sm sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            label={statusMeta.label}
            className={statusMeta.badgeClass}
            dotClass={statusMeta.dotClass}
          />
          <Badge label={priorityMeta.label} className={priorityMeta.badgeClass} />
          {overdue && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Overdue
            </span>
          )}
          {projectLabel && (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              <FolderKanban className="h-3 w-3 text-slate-400" />
              {projectLabel}
            </span>
          )}
        </div>

        <div>
          {onSelect ? (
            <button
              type="button"
              onClick={() => onSelect(task)}
              className="text-left text-sm font-semibold text-slate-900 hover:text-indigo-600"
            >
              {task.title}
            </button>
          ) : (
            <h3 className="text-sm font-semibold text-slate-900">{task.title}</h3>
          )}
          {task.description && (
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">
              {task.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span
            className={`inline-flex items-center gap-1.5 ${
              overdue ? 'font-semibold text-rose-600' : ''
            }`}
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            {formatDeadline(task.deadline)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {assigneeLabel}
          </span>
          {typeof task.commentCount === 'number' && (
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {task.commentCount} comments
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2">
        {onSelect && (
          <button
            type="button"
            onClick={() => onSelect(task)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Details
          </button>
        )}
        {onEdit && (
          <button
            type="button"
            onClick={() => onEdit(task)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
        )}
      </div>
    </article>
  );
}

export default TaskCard;
