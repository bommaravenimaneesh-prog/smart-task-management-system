import { Link } from 'react-router-dom';
import { Calendar, FolderKanban, Users } from 'lucide-react';
import { formatDeadline, PROJECT_STATUS_META } from '../../utils/taskStyles';
import Badge from '../common/Badge';

/**
 * Reusable project summary card linked to the project details workspace.
 */
function ProjectCard({ project, currentUserId, onSelect }) {
  const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;
  const projectId = project._id || project.id;

  const ownerId = project.owner?._id || project.owner;
  const userMembership = currentUserId
    ? project.members?.find((m) => (m.user?._id || m.user) === currentUserId)
    : null;
  const userRole =
    currentUserId && ownerId === currentUserId ? 'owner' : userMembership?.role;

  const hasTaskProgress =
    typeof project.taskCount === 'number' &&
    typeof project.completedTaskCount === 'number';
  const progressPct =
    hasTaskProgress && project.taskCount > 0
      ? Math.round((project.completedTaskCount / project.taskCount) * 100)
      : 0;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-slate-300 hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
            </div>
            <h3 className="line-clamp-1 text-base font-semibold text-slate-900">
              {project.name}
            </h3>
          </div>
          <Badge
            label={statusMeta.label}
            className={statusMeta.badgeClass}
            dotClass={statusMeta.dotClass}
          />
        </div>

        <p className="mt-3 line-clamp-2 text-sm text-slate-500">
          {project.description || 'No description provided.'}
        </p>
      </div>

      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
        {hasTaskProgress && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>Task Progress</span>
              <span className="font-semibold text-slate-700">
                {project.completedTaskCount}/{project.taskCount} ({progressPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            {project.members?.length ?? 0} members
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            {formatDeadline(project.dueDate)}
          </span>
        </div>

        {userRole && (
          <p className="text-[11px] font-medium capitalize text-slate-500">
            Your role: <span className="font-semibold text-slate-700">{userRole}</span>
          </p>
        )}

        {onSelect ? (
          <button
            type="button"
            onClick={() => onSelect(project)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Open Workspace
          </button>
        ) : (
          <Link
            to={`/projects/${projectId}`}
            className="block w-full rounded-lg border border-slate-200 bg-slate-50 py-2 text-center text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Open Workspace
          </Link>
        )}
      </div>
    </article>
  );
}

export default ProjectCard;
