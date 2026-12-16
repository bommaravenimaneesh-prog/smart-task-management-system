import { useCallback, useEffect, useState } from 'react';
import { FolderKanban, Plus } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Pagination from '../components/common/Pagination';
import SearchFilterBar from '../components/common/SearchFilterBar';
import Spinner from '../components/common/Spinner';
import ProjectCard from '../components/projects/ProjectCard';
import ProjectFormModal from '../components/projects/ProjectFormModal';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { listProjects } from '../services/projectService';

function ProjectsPage() {
  const { user } = useAuth();

  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listProjects({
        search: debouncedSearch.trim(),
        status: statusFilter,
        page,
        limit: 12,
      });
      setProjects(result.projects || []);
      setPagination(result.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleReset = () => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Create workspaces, manage team members, and enforce project-level permissions."
        badge={`${pagination.total} Projects`}
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
        searchPlaceholder="Search projects by name..."
        onReset={handleReset}
        filters={[
          {
            id: 'project-status',
            label: 'Filter by project status',
            value: statusFilter,
            onChange: (value) => {
              setStatusFilter(value);
              setPage(1);
            },
            options: [
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'planning', label: 'Planning' },
              { value: 'on_hold', label: 'On Hold' },
              { value: 'archived', label: 'Archived' },
            ],
          },
        ]}
      />

      <ErrorBanner error={error} />

      {loading ? (
        <Spinner label="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={search || statusFilter !== 'all' ? 'No matching projects' : 'No projects yet'}
          description={
            search || statusFilter !== 'all'
              ? 'Try clearing your search or status filter.'
              : 'Create your first project to start organizing tasks and collaborating with team members.'
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project._id}
                project={project}
                currentUserId={user?._id}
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

      <ProjectFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSuccess={() => {
          setPage(1);
          fetchProjects();
        }}
      />
    </div>
  );
}

export default ProjectsPage;
