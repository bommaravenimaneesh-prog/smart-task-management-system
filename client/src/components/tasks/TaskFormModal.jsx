import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { createTask, updateTask } from '../../services/taskService';
import ErrorBanner from '../common/ErrorBanner';
import Modal from '../common/Modal';

/**
 * Create & Edit Task modal connected to /api/tasks.
 */
function TaskFormModal({
  isOpen,
  onClose,
  initialTask = null,
  projects = [],
  defaultProjectId = '',
  onSuccess,
}) {
  const isEditing = Boolean(initialTask);
  const toast = useToast();

  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
    status: 'todo',
    deadline: '',
    projectId: '',
    assignee: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTask) {
      setForm({
        title: initialTask.title || '',
        description: initialTask.description || '',
        priority: initialTask.priority || 'medium',
        status: initialTask.status || 'todo',
        deadline: initialTask.deadline ? initialTask.deadline.slice(0, 10) : '',
        projectId: initialTask.project?._id || initialTask.project || '',
        assignee: initialTask.assignee?._id || initialTask.assignee || '',
      });
    } else {
      setForm({
        title: '',
        description: '',
        priority: 'medium',
        status: 'todo',
        deadline: '',
        projectId: defaultProjectId || projects[0]?._id || '',
        assignee: '',
      });
    }
    setError(null);
    // Only reset form fields when the modal opens or target task changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTask, isOpen]);

  const selectedProject = useMemo(
    () => projects.find((proj) => proj._id === form.projectId),
    [projects, form.projectId]
  );

  const projectMembers = useMemo(
    () => selectedProject?.members || [],
    [selectedProject]
  );

  const updateField = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'projectId' ? { assignee: '' } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      const commonPayload = {
        title: form.title,
        description: form.description,
        status: form.status,
        priority: form.priority,
        deadline: form.deadline ? form.deadline : null,
        assignee: form.assignee ? form.assignee : null,
      };

      const savedTask = isEditing
        ? await updateTask(initialTask._id, commonPayload)
        : await createTask({
            ...commonPayload,
            projectId: form.projectId,
          });

      toast.success(
        isEditing
          ? `Task "${savedTask.title}" updated.`
          : `Task "${savedTask.title}" created.`
      );
      onSuccess?.(savedTask);
      onClose();
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create Task'}
      subtitle="Set task details, priority level, workflow status, deadline, and assignee"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorBanner error={error} />

        <div>
          <label htmlFor="task-title" className="block text-xs font-semibold text-slate-700">
            Task Title
          </label>
          <input
            id="task-title"
            type="text"
            required
            value={form.title}
            onChange={updateField('title')}
            placeholder="e.g., Implement JWT authorization middleware"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="task-description" className="block text-xs font-semibold text-slate-700">
            Description
          </label>
          <textarea
            id="task-description"
            rows={3}
            value={form.description}
            onChange={updateField('description')}
            placeholder="Describe acceptance criteria, dependencies, or technical notes..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="task-status" className="block text-xs font-semibold text-slate-700">
              Status
            </label>
            <select
              id="task-status"
              value={form.status}
              onChange={updateField('status')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-priority" className="block text-xs font-semibold text-slate-700">
              Priority
            </label>
            <select
              id="task-priority"
              value={form.priority}
              onChange={updateField('priority')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-deadline" className="block text-xs font-semibold text-slate-700">
              Deadline
            </label>
            <input
              id="task-deadline"
              type="date"
              value={form.deadline}
              onChange={updateField('deadline')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="task-project" className="block text-xs font-semibold text-slate-700">
              Project
            </label>
            <select
              id="task-project"
              required
              disabled={isEditing}
              value={form.projectId}
              onChange={updateField('projectId')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none disabled:bg-slate-50"
            >
              {projects.length === 0 ? (
                <option value="">Create a project first</option>
              ) : (
                projects.map((proj) => (
                  <option key={proj._id} value={proj._id}>
                    {proj.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="task-assignee" className="block text-xs font-semibold text-slate-700">
              Assignee
            </label>
            <select
              id="task-assignee"
              value={form.assignee}
              onChange={updateField('assignee')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Unassigned</option>
              {projectMembers.map((member) => {
                const memberUser = member.user || {};
                const memberId = memberUser._id || member.user;
                return (
                  <option key={memberId} value={memberId}>
                    {memberUser.name || memberUser.email || memberId} ({member.role})
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (!isEditing && !form.projectId)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isEditing ? 'Update Task' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default TaskFormModal;
