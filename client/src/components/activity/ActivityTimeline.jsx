import {
  Activity,
  ArrowRightLeft,
  FolderPlus,
  MessageSquarePlus,
  PlusCircle,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import EmptyState from '../common/EmptyState';

const ACTION_ICON_MAP = {
  project_created: { icon: FolderPlus, style: 'bg-indigo-50 text-indigo-600 ring-indigo-200' },
  project_updated: { icon: Activity, style: 'bg-slate-100 text-slate-700 ring-slate-200' },
  member_added: { icon: UserPlus, style: 'bg-emerald-50 text-emerald-600 ring-emerald-200' },
  member_removed: { icon: UserMinus, style: 'bg-rose-50 text-rose-600 ring-rose-200' },
  member_role_changed: { icon: UserCheck, style: 'bg-amber-50 text-amber-600 ring-amber-200' },
  created: { icon: PlusCircle, style: 'bg-emerald-50 text-emerald-600 ring-emerald-200' },
  task_created: { icon: PlusCircle, style: 'bg-emerald-50 text-emerald-600 ring-emerald-200' },
  task_updated: { icon: Activity, style: 'bg-sky-50 text-sky-600 ring-sky-200' },
  status_changed: { icon: ArrowRightLeft, style: 'bg-indigo-50 text-indigo-600 ring-indigo-200' },
  task_status_changed: { icon: ArrowRightLeft, style: 'bg-indigo-50 text-indigo-600 ring-indigo-200' },
  task_assigned: { icon: UserCheck, style: 'bg-amber-50 text-amber-600 ring-amber-200' },
  task_deleted: { icon: Trash2, style: 'bg-rose-50 text-rose-600 ring-rose-200' },
  commented: { icon: MessageSquarePlus, style: 'bg-sky-50 text-sky-600 ring-sky-200' },
  comment_added: { icon: MessageSquarePlus, style: 'bg-sky-50 text-sky-600 ring-sky-200' },
  deleted: { icon: Trash2, style: 'bg-rose-50 text-rose-600 ring-rose-200' },
  comment_deleted: { icon: Trash2, style: 'bg-rose-50 text-rose-600 ring-rose-200' },
};

/**
 * Chronological activity timeline rendering real ActivityLog records from MongoDB.
 */
function ActivityTimeline({ events = [], emptyTitle = 'No activity records yet' }) {
  if (events.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title={emptyTitle}
        description="Project creations, member updates, task transitions, and comment activity will appear chronologically here."
      />
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <ol className="relative space-y-6 border-l border-slate-200 pl-6">
        {events.map((event) => {
          const actionKey = event.action || event.type;
          const meta = ACTION_ICON_MAP[actionKey] || {
            icon: Activity,
            style: 'bg-slate-100 text-slate-600 ring-slate-200',
          };
          const Icon = meta.icon;
          const actorName =
            typeof event.actor === 'string'
              ? event.actor
              : event.actor?.name || 'Team Member';
          const formattedTime =
            event.timestamp ||
            (event.createdAt
              ? new Date(event.createdAt).toLocaleString()
              : '');

          return (
            <li key={event._id || event.id} className="relative">
              <span
                className={`absolute -left-[37px] flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-white ${meta.style}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>

              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-slate-800">
                  <span className="font-semibold text-slate-900">{actorName}</span>{' '}
                  {event.summary}
                </p>
                {formattedTime && (
                  <time className="text-xs text-slate-400">{formattedTime}</time>
                )}
              </div>
              {event.details && (
                <p className="mt-1 text-xs text-slate-500">{event.details}</p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default ActivityTimeline;
