import { useCallback, useEffect, useState } from 'react';
import ActivityTimeline from '../components/activity/ActivityTimeline';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Pagination from '../components/common/Pagination';
import SearchFilterBar from '../components/common/SearchFilterBar';
import Spinner from '../components/common/Spinner';
import { getProjectActivity } from '../services/activityService';
import { listProjects } from '../services/projectService';

function ActivityPage() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadProjects() {
      try {
        const res = await listProjects({ limit: 50 });
        if (!active) return;
        const items = res.projects || [];
        setProjects(items);
        if (items.length > 0) {
          setSelectedProjectId(items[0]._id);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err);
          setLoading(false);
        }
      }
    }
    loadProjects();
    return () => {
      active = false;
    };
  }, []);

  const loadActivity = useCallback(async () => {
    if (!selectedProjectId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getProjectActivity(selectedProjectId, { page, limit: 20 });
      setLogs(res.logs || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, page]);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const filteredEvents = logs.filter((event) => {
    const actorName = event.actor?.name || '';
    const matchesSearch =
      !search ||
      event.summary?.toLowerCase().includes(search.toLowerCase()) ||
      actorName.toLowerCase().includes(search.toLowerCase());
    const matchesType = eventFilter === 'all' || event.action === eventFilter;
    return matchesSearch && matchesType;
  });

  const handleReset = () => {
    setSearch('');
    setEventFilter('all');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        description="Chronological audit trail of project, member, task, and comment events."
        badge={`${pagination.total} Events`}
        actions={
          projects.length > 0 && (
            <select
              aria-label="Select project activity"
              value={selectedProjectId}
              onChange={(e) => {
                setSelectedProjectId(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter loaded activity by actor or summary..."
        onReset={handleReset}
        filters={[
          {
            id: 'activity-type',
            label: 'Filter by event type',
            value: eventFilter,
            onChange: setEventFilter,
            options: [
              { value: 'all', label: 'All Events' },
              { value: 'project_created', label: 'Project Created' },
              { value: 'project_updated', label: 'Project Updated' },
              { value: 'member_added', label: 'Member Added' },
              { value: 'member_removed', label: 'Member Removed' },
              { value: 'task_created', label: 'Task Created' },
              { value: 'task_updated', label: 'Task Updated' },
              { value: 'task_status_changed', label: 'Status Changed' },
              { value: 'task_assigned', label: 'Task Assigned' },
              { value: 'comment_added', label: 'Comment Added' },
              { value: 'comment_deleted', label: 'Comment Deleted' },
            ],
          },
        ]}
      />

      <ErrorBanner error={error} />

      {loading ? (
        <Spinner label="Loading activity logs..." />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects available"
          description="Create or join a project to track activity logs."
        />
      ) : (
        <>
          <ActivityTimeline events={filteredEvents} />
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export default ActivityPage;
