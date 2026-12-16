import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ListTodo, Plus } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Pagination from '../components/common/Pagination';
import SearchFilterBar from '../components/common/SearchFilterBar';
import Spinner from '../components/common/Spinner';
import TaskCard from '../components/tasks/TaskCard';
import TaskDetailModal from '../components/tasks/TaskDetailModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import { useDebounce } from '../hooks/useDebounce';
import { listProjects } from '../services/projectService';
import { listTasks } from '../services/taskService';

function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const debouncedSearch = useDebounce(search, 250);
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [overdueFilter, setOverdueFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  useEffect(() => {
    const querySearch = searchParams.get('search') || '';
    setSearch(querySearch);
  }, [searchParams]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [tasksRes, projectsRes] = await Promise.all([
        listTasks({
          search: debouncedSearch.trim(),
          project: projectFilter,
          status: statusFilter,
          priority: priorityFilter,
          overdue: overdueFilter === 'all' ? undefined : overdueFilter,
          page,
          limit: 10,
        }),
        listProjects({ limit: 50 }),
      ]);
      setTasks(tasksRes.tasks || []);
      setPagination(tasksRes.pagination || { page: 1, totalPages: 1, total: 0 });
      setProjects(projectsRes.projects || []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, projectFilter, statusFilter, priorityFilter, overdueFilter, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenCreate = () => {
    setEditingTask(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (task) => {
    setEditingTask(task);
    setModalOpen(true);
  };

  const handleReset = () => {
    setSearch('');
    setProjectFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setOverdueFilter('all');
    setPage(1);
    if (searchParams.has('search')) {
      setSearchParams({});
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Create, assign, filter, and track tasks across all accessible projects."
        badge={`${pagination.total} Tasks`}
        actions={
          <button
            type="button"
            disabled={projects.length === 0}
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            New Task
          </button>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search tasks by title..."
        onReset={handleReset}
        filters={[
          {
            id: 'task-project',
            label: 'Filter by project',
            value: projectFilter,
            onChange: (value) => {
              setProjectFilter(value);
              setPage(1);
            },
            options: [
              { value: 'all', label: 'All Projects' },
              ...projects.map((p) => ({ value: p._id, label: p.name })),
            ],
          },
          {
            id: 'task-status',
            label: 'Filter by status',
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { value: 'all', label: 'All Statuses' },
              { value: 'todo', label: 'To Do' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
            ],
          },
          {
            id: 'task-priority',
            label: 'Filter by priority',
            value: priorityFilter,
            onChange: (value) => {
              setPriorityFilter(value);
              setPage(1);
            },
            options: [
              { value: 'all', label: 'All Priorities' },
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
              { value: 'critical', label: 'Critical' },
            ],
          },
          {
            id: 'task-overdue',
            label: 'Filter by deadline state',
            value: overdueFilter,
            onChange: (value) => {
              setOverdueFilter(value);
              setPage(1);
            },
            options: [
              { value: 'all', label: 'All Deadlines' },
              { value: 'true', label: 'Overdue Only' },
              { value: 'false', label: 'On Track / Completed' },
            ],
          },
        ]}
      />

      <ErrorBanner error={error} />

      {loading ? (
        <Spinner label="Loading tasks..." />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title={projects.length === 0 ? 'Create a project first' : 'No matching tasks found'}
          description={
            projects.length === 0
              ? 'Tasks belong to projects. Create a project on the Projects page before adding tasks.'
              : 'Create a new task or adjust your search and filter criteria.'
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {tasks.map((task) => (
              <TaskCard
                key={task._id}
                task={task}
                onSelect={() => setSelectedTaskId(task._id)}
                onEdit={handleOpenEdit}
              />
            ))}
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialTask={editingTask}
        projects={projects}
        defaultProjectId={projectFilter !== 'all' ? projectFilter : ''}
        onSuccess={loadData}
      />

      <TaskDetailModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={loadData}
      />
    </div>
  );
}

export default TasksPage;
