import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { createProject, updateProject } from '../../services/projectService';
import ErrorBanner from '../common/ErrorBanner';
import Modal from '../common/Modal';

const INITIAL_FORM = {
  name: '',
  description: '',
  status: 'active',
  dueDate: '',
};

/**
 * Create & Edit Project modal connected to /api/projects.
 */
function ProjectFormModal({ isOpen, onClose, initialProject = null, onSuccess }) {
  const isEditing = Boolean(initialProject);
  const toast = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialProject) {
      setForm({
        name: initialProject.name || '',
        description: initialProject.description || '',
        status: initialProject.status || 'active',
        dueDate: initialProject.dueDate ? initialProject.dueDate.slice(0, 10) : '',
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setError(null);
  }, [initialProject, isOpen]);

  const updateField = (field) => (event) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        status: form.status,
        dueDate: form.dueDate ? form.dueDate : null,
      };

      const savedProject = isEditing
        ? await updateProject(initialProject._id, payload)
        : await createProject(payload);

      toast.success(
        isEditing
          ? `Project "${savedProject.name}" updated.`
          : `Project "${savedProject.name}" created.`
      );
      onSuccess?.(savedProject);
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
      title={isEditing ? 'Edit Project' : 'Create Project'}
      subtitle="Define a collaborative workspace for team members and tasks"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorBanner error={error} />

        <div>
          <label htmlFor="project-name" className="block text-xs font-semibold text-slate-700">
            Project Name
          </label>
          <input
            id="project-name"
            type="text"
            required
            value={form.name}
            onChange={updateField('name')}
            placeholder="e.g., Q4 Platform Release"
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="project-description" className="block text-xs font-semibold text-slate-700">
            Description
          </label>
          <textarea
            id="project-description"
            rows={3}
            value={form.description}
            onChange={updateField('description')}
            placeholder="Outline goals, deliverables, and team scope..."
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="project-status" className="block text-xs font-semibold text-slate-700">
              Status
            </label>
            <select
              id="project-status"
              value={form.status}
              onChange={updateField('status')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="active">Active</option>
              <option value="planning">Planning</option>
              <option value="on_hold">On Hold</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label htmlFor="project-due" className="block text-xs font-semibold text-slate-700">
              Target Deadline
            </label>
            <input
              id="project-due"
              type="date"
              value={form.dueDate}
              onChange={updateField('dueDate')}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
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
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isEditing ? 'Save Changes' : 'Create Project'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default ProjectFormModal;
