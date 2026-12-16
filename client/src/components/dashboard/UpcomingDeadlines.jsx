import { CalendarClock } from 'lucide-react';
import { formatDeadline, isTaskOverdue, PRIORITY_META } from '../../utils/taskStyles';
import Badge from '../common/Badge';

/**
 * Dashboard card highlighting upcoming and overdue task deadlines.
 */
function UpcomingDeadlines({ tasks = [], onSelectTask }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Upcoming Deadlines
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tasks sorted by nearest due date
          </p>
        </div>
        <CalendarClock className="h-5 w-5 text-slate-400" aria-hidden="true" />
      </div>

      {tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
          <p className="text-xs font-medium text-slate-700">
            No upcoming deadlines
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Tasks with assigned deadlines will appear here automatically.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {tasks.map((task) => {
            const priorityMeta = PRIORITY_META[task.priority] || PRIORITY_META.medium;
            const overdue =
              typeof task.isOverdue === 'boolean'
                ? task.isOverdue
                : isTaskOverdue(task.deadline, task.status);

            return (
              <li
                key={task._id || task.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  {onSelectTask ? (
                    <button
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className="block w-full truncate text-left text-sm font-medium text-slate-800 hover:text-indigo-600"
                    >
                      {task.title}
                    </button>
                  ) : (
                    <p className="truncate text-sm font-medium text-slate-800">
                      {task.title}
                    </p>
                  )}
                  <p
                    className={`mt-0.5 text-xs ${
                      overdue ? 'font-semibold text-rose-600' : 'text-slate-500'
                    }`}
                  >
                    {overdue ? 'Overdue · ' : ''}
                    {formatDeadline(task.deadline)}
                  </p>
                </div>
                <Badge label={priorityMeta.label} className={priorityMeta.badgeClass} />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default UpcomingDeadlines;
