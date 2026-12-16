import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Loader2,
  Pencil,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import ActivityTimeline from '../components/activity/ActivityTimeline';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import TaskCard from '../components/tasks/TaskCard';
import TaskDetailModal from '../components/tasks/TaskDetailModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getProjectActivity } from '../services/activityService';
import {
  addProjectMember,
  deleteProject,
  getProjectById,
  removeProjectMember,
  updateProjectMemberRole,
} from '../services/projectService';
import { listTasks } from '../services/taskService';
import { formatDeadline, PROJECT_STATUS_META } from '../utils/taskStyles';

function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const [project, setProject] = useState(null);
  const [projectRole, setProjectRole] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState('member');
  const [addingMember, setAddingMember] = useState(false);
  const [memberError, setMemberError] = useState(null);
  const [deletingProject, setDeletingProject] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projectData, tasksData, activityData] = await Promise.all([
        getProjectById(id),
        listTasks({ project: id, limit: 50 }),
        getProjectActivity(id, { limit: 15 }),
      ]);
      setProject(projectData.project);
      setProjectRole(projectData.projectRole);
      setTasks(tasksData.tasks || []);
      setLogs(activityData.logs || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const canEditProject = projectRole === 'owner' || projectRole === 'manager';
  const canDeleteProject = projectRole === 'owner';
  const canManageMembers = projectRole === 'owner' || projectRole === 'manager';
  const canChangeMemberRoles = projectRole === 'owner';
  const canCreateTasks =
    projectRole === 'owner' || projectRole === 'manager' || projectRole === 'member';

  const handleAddMember = async (event) => {
    event.preventDefault();
    if (addingMember) return;

    setMemberError(null);
    setAddingMember(true);
    try {
      const updated = await addProjectMember(id, {
        email: memberEmail.trim(),
        role: memberRole,
      });
      setProject(updated);
      setMemberEmail('');
      toast.success('Project member added.');
      const activityData = await getProjectActivity(id, { limit: 15 });
      setLogs(activityData.logs || []);
    } catch (err) {
      setMemberError(err);
    } finally {
      setAddingMember(false);
    }
  };

  const handleRoleChange = async (memberId, nextRole) => {
    try {
      const updated = await updateProjectMemberRole(id, memberId, nextRole);
      setProject(updated);
      toast.success('Member role updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRemoveMember = async (memberId) => {
    try {
      const updated = await removeProjectMember(id, memberId);
      setProject(updated);
      toast.success('Member removed from project.');
      loadWorkspace();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteProject = async () => {
    if (deletingProject) return;
    setDeletingProject(true);
    try {
      await deleteProject(id);
      toast.success('Project deleted.');
      navigate('/projects', { replace: true });
    } catch (err) {
      toast.error(err.message);
      setDeletingProject(false);
    }
  };

  if (loading) {
    return <Spinner label="Loading project workspace..." />;
  }

  if (error && !project) {
    return (
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Projects
        </Link>
        <ErrorBanner error={error} />
      </div>
    );
  }

  const statusMeta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Projects
        </Link>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Calendar className="h-3.5 w-3.5" />
          <span>Deadline: {formatDeadline(project.dueDate)}</span>
        </div>
      </div>

      <PageHeader
        title={project.name}
        description={project.description || 'No project description provided.'}
        badge={`Your Role: ${projectRole}`}
        actions={
          <>
            <Badge
              label={statusMeta.label}
              className={statusMeta.badgeClass}
              dotClass={statusMeta.dotClass}
            />
            {canEditProject && (
              <button
                type="button"
                onClick={() => setEditProjectOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit Project
              </button>
            )}
            {canDeleteProject && (
              <button
                type="button"
                disabled={deletingProject}
                onClick={handleDeleteProject}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
            {canCreateTasks && (
              <button
                type="button"
                onClick={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                New Task
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Project Tasks */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Project Tasks ({tasks.length})
            </h2>
            <Link
              to={`/kanban?project=${id}`}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View Kanban Board
            </Link>
          </div>

          {tasks.length === 0 ? (
            <EmptyState
              title="No tasks in this project yet"
              description={
                canCreateTasks
                  ? 'Click "New Task" to create the first task for this workspace.'
                  : 'Tasks added by project members will appear here.'
              }
            />
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <TaskCard
                  key={task._id}
                  task={task}
                  onSelect={() => setSelectedTaskId(task._id)}
                  onEdit={
                    canEditProject ||
                    (projectRole === 'member' &&
                      (task.assignee?._id === user?._id ||
                        task.createdBy?._id === user?._id))
                      ? (selected) => {
                          setEditingTask(selected);
                          setTaskModalOpen(true);
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          {/* Project Activity */}
          <div className="pt-2">
            <h2 className="mb-3 text-base font-semibold text-slate-900">
              Project Activity
            </h2>
            <ActivityTimeline events={logs} />
          </div>
        </section>

        {/* Team Members & Role Permissions */}
        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Team Members ({project.members?.length || 0})
                </h2>
              </div>
              <Shield className="h-4 w-4 text-slate-400" />
            </div>

            {canManageMembers && (
              <form onSubmit={handleAddMember} className="mb-5 space-y-2.5 border-b border-slate-100 pb-4">
                <ErrorBanner error={memberError} />
                <label htmlFor="add-member-email" className="block text-xs font-semibold text-slate-700">
                  Add Member by Email
                </label>
                <input
                  id="add-member-email"
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                />
                <div className="flex gap-2">
                  <select
                    aria-label="Member role"
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="member">Member</option>
                    <option value="viewer">Viewer</option>
                    {projectRole === 'owner' && <option value="manager">Manager</option>}
                  </select>
                  <button
                    type="submit"
                    disabled={addingMember}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {addingMember ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" />
                    )}
                    Add
                  </button>
                </div>
              </form>
            )}

            <ul className="divide-y divide-slate-100">
              {project.members?.map((member) => {
                const memberUser = member.user || {};
                const memberId = memberUser._id || member.user;
                const isOwnerRow = member.role === 'owner';
                const canRemoveThisMember =
                  !isOwnerRow &&
                  (projectRole === 'owner' ||
                    (projectRole === 'manager' && member.role !== 'manager'));

                return (
                  <li
                    key={memberId}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {memberUser.name || 'User'}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {memberUser.email}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {canChangeMemberRoles && !isOwnerRow ? (
                        <select
                          aria-label={`Change role for ${memberUser.name}`}
                          value={member.role}
                          onChange={(e) => handleRoleChange(memberId, e.target.value)}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
                        >
                          <option value="manager">manager</option>
                          <option value="member">member</option>
                          <option value="viewer">viewer</option>
                        </select>
                      ) : (
                        <Badge
                          label={member.role}
                          className="bg-slate-100 text-slate-700 ring-slate-200 capitalize"
                        />
                      )}

                      {canRemoveThisMember && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(memberId)}
                          aria-label={`Remove ${memberUser.name}`}
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>

      <ProjectFormModal
        isOpen={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        initialProject={project}
        onSuccess={loadWorkspace}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        initialTask={editingTask}
        defaultProjectId={id}
        projects={[project]}
        onSuccess={loadWorkspace}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        projectRole={projectRole}
        projectMembers={project.members || []}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={loadWorkspace}
      />
    </div>
  );
}

export default ProjectDetailPage;
