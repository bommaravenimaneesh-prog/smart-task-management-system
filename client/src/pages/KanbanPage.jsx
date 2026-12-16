import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import KanbanBoard from '../components/kanban/KanbanBoard';
import TaskDetailModal from '../components/tasks/TaskDetailModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { useToast } from '../hooks/useToast';
import { listProjects } from '../services/projectService';
import { listTasks, updateTaskStatus } from '../services/taskService';

function KanbanPage() {
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => searchParams.get('project') || 'all'
  );
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tasksRes, projectsRes] = await Promise.all([
        listTasks({
          project: selectedProjectId,
          limit: 100,
          sortBy: 'position',
          sortOrder: 'asc',
        }),
        listProjects({ limit: 50 }),
      ]);
      setTasks(tasksRes.tasks || []);
      setProjects(projectsRes.projects || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const handleMoveTask = async (taskId, nextStatus) => {
    const previousTasks = tasks;

    // Optimistic column update
    setTasks((prev) =>
      prev.map((task) =>
        (task._id || task.id) === taskId ? { ...task, status: nextStatus } : task
      )
    );

    try {
      const updated = await updateTaskStatus(taskId, nextStatus);
      setTasks((prev) =>
        prev.map((task) => ((task._id || task.id) === taskId ? updated : task))
      );
      toast.success('Task moved and saved.');
    } catch (err) {
      // Roll back if backend rejects permission or validation
      setTasks(previousTasks);
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kanban Board"
        description="Drag and drop tasks across To Do, In Progress, and Completed columns. Changes persist immediately to MongoDB."
        badge={`${tasks.length} Tasks`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter Kanban by project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={projects.length === 0}
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              New Task
            </button>
          </div>
        }
      />

      <ErrorBanner error={error} />

      {loading ? (
        <Spinner label="Loading Kanban board..." />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects available"
          description="Create a project first to organize tasks on the Kanban board."
        />
      ) : (
        <KanbanBoard
          tasks={tasks}
          onMoveTask={handleMoveTask}
          onSelectTask={(task) => setSelectedTaskId(task._id || task.id)}
        />
      )}

      <TaskFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        defaultProjectId={selectedProjectId !== 'all' ? selectedProjectId : ''}
        onSuccess={loadBoard}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={loadBoard}
      />
    </div>
  );
}

export default KanbanPage;
