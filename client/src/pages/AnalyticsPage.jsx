import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  ListChecks,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import StatCard from '../components/common/StatCard';
import AnalyticsChart from '../components/dashboard/AnalyticsChart';
import { getAnalyticsOverview } from '../services/analyticsService';
import { listProjects } from '../services/projectService';

function AnalyticsPage() {
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    listProjects({ limit: 50 })
      .then((res) => {
        if (active) setProjects(res.projects || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAnalyticsOverview({
        project: projectFilter,
        status: statusFilter,
        priority: priorityFilter,
        startDate,
        endDate,
      });
      setAnalytics(data);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [projectFilter, statusFilter, priorityFilter, startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleReset = () => {
    setProjectFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const hasFilters =
    projectFilter !== 'all' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    Boolean(startDate) ||
    Boolean(endDate);

  const summary = analytics?.summary || {
    totalProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    completionRate: 0,
  };
  const onTimeVsLate = analytics?.onTimeVsLate || {
    onTime: 0,
    late: 0,
    rate: null,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productivity Analytics"
        description="Real-time statistics computed directly via MongoDB aggregation pipelines."
        badge={`${summary.totalTasks} Tasks Analyzed`}
      />

      {/* Analytics Filter Toolbar */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <label htmlFor="analytics-project" className="block text-[11px] font-semibold text-slate-500">
            Project
          </label>
          <select
            id="analytics-project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="analytics-status" className="block text-[11px] font-semibold text-slate-500">
            Status
          </label>
          <select
            id="analytics-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div>
          <label htmlFor="analytics-priority" className="block text-[11px] font-semibold text-slate-500">
            Priority
          </label>
          <select
            id="analytics-priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>

        <div>
          <label htmlFor="analytics-start" className="block text-[11px] font-semibold text-slate-500">
            From Date
          </label>
          <input
            id="analytics-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="analytics-end" className="block text-[11px] font-semibold text-slate-500">
            To Date
          </label>
          <input
            id="analytics-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="mt-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <ErrorBanner error={error} />

      {loading ? (
        <Spinner label="Running database aggregations..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Total Projects"
              value={summary.totalProjects}
              description="Accessible scoped projects"
              icon={FolderKanban}
              tone="slate"
            />
            <StatCard
              label="Total Tasks"
              value={summary.totalTasks}
              description={`${summary.pendingTasks} pending`}
              icon={ListChecks}
              tone="indigo"
            />
            <StatCard
              label="Completion Rate"
              value={summary.totalTasks > 0 ? `${summary.completionRate}%` : '—'}
              description={`${summary.completedTasks} completed`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="On-Time Delivery"
              value={onTimeVsLate.rate !== null ? `${onTimeVsLate.rate}%` : '—'}
              description={`${onTimeVsLate.onTime} on-time · ${onTimeVsLate.late} late`}
              icon={TrendingUp}
              tone="indigo"
            />
            <StatCard
              label="Overdue Tasks"
              value={summary.overdueTasks}
              description="Active tasks past deadline"
              icon={AlertTriangle}
              tone="rose"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <AnalyticsChart
              variant="area"
              title="Task Completion Trends"
              subtitle="Completed tasks grouped by completion date"
              data={analytics?.completionTrends || []}
              emptyDescription="Complete tasks to visualize daily completion trends."
            />

            <AnalyticsChart
              variant="pie"
              title="Priority Distribution"
              subtitle="Share of tasks across Low, Medium, High, and Critical priorities"
              data={analytics?.priorityDistribution || []}
              emptyDescription="No tasks match the current filters."
            />
          </div>

          <AnalyticsChart
            variant="bar"
            title="Task Status Distribution"
            subtitle="Aggregated counts across To Do, In Progress, and Completed"
            data={analytics?.statusDistribution || []}
            emptyDescription="No tasks match the current filters."
          />
        </>
      )}
    </div>
  );
}

export default AnalyticsPage;
