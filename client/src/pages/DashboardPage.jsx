import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListChecks,
} from 'lucide-react';
import ActivityTimeline from '../components/activity/ActivityTimeline';
import ErrorBanner from '../components/common/ErrorBanner';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import StatCard from '../components/common/StatCard';
import AnalyticsChart from '../components/dashboard/AnalyticsChart';
import UpcomingDeadlines from '../components/dashboard/UpcomingDeadlines';
import TaskDetailModal from '../components/tasks/TaskDetailModal';
import { useAuth } from '../hooks/useAuth';
import { getProjectActivity } from '../services/activityService';
import { getAnalyticsOverview } from '../services/analyticsService';
import { listProjects } from '../services/projectService';
import { listTasks } from '../services/taskService';

function DashboardPage() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState({
    totalProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
  });
  const [statusChartData, setStatusChartData] = useState([]);
  const [upcomingTasks, setUpcomingTasks] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, projectsRes, deadlinesRes] = await Promise.all([
        getAnalyticsOverview(),
        listProjects({ limit: 3 }),
        listTasks({ sortBy: 'deadline', sortOrder: 'asc', limit: 10 }),
      ]);

      setSummary(
        analyticsRes.summary || {
          totalProjects: 0,
          totalTasks: 0,
          completedTasks: 0,
          pendingTasks: 0,
          overdueTasks: 0,
        }
      );
      setStatusChartData(analyticsRes.statusDistribution || []);

      const withDeadlines = (deadlinesRes.tasks || [])
        .filter((t) => Boolean(t.deadline) && t.status !== 'completed')
        .slice(0, 5);
      setUpcomingTasks(withDeadlines);

      const topProjects = projectsRes.projects || [];
      if (topProjects.length > 0) {
        const activityLists = await Promise.all(
          topProjects.map((p) => getProjectActivity(p._id, { limit: 5 }))
        );
        const mergedLogs = activityLists
          .flatMap((res) => res.logs || [])
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 6);
        setRecentActivity(mergedLogs);
      } else {
        setRecentActivity([]);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name || 'Developer'}`}
        description="Live overview of your accessible projects, task progress, upcoming deadlines, and recent activity."
        badge="Connected to MongoDB"
        actions={
          <>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Projects ({summary.totalProjects})
            </Link>
            <Link
              to="/kanban"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              Open Kanban
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      <ErrorBanner error={error} />

      {loading ? (
        <Spinner label="Loading dashboard metrics..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Total Projects"
              value={summary.totalProjects}
              description="Workspaces you belong to"
              icon={FolderKanban}
              tone="slate"
            />
            <StatCard
              label="Total Tasks"
              value={summary.totalTasks}
              description="Across accessible projects"
              icon={ListChecks}
              tone="indigo"
            />
            <StatCard
              label="Completed Tasks"
              value={summary.completedTasks}
              description="Finished tasks"
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Pending Tasks"
              value={summary.pendingTasks}
              description="To Do & In Progress"
              icon={Clock}
              tone="amber"
            />
            <StatCard
              label="Overdue Tasks"
              value={summary.overdueTasks}
              description="Past-due active tasks"
              icon={AlertTriangle}
              tone="rose"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <AnalyticsChart
                title="Task Completion Overview"
                subtitle="Database aggregation across To Do, In Progress, and Completed"
                data={statusChartData}
                emptyDescription="Create tasks in a project to view live status counts."
              />
            </div>

            <div className="lg:col-span-1">
              <UpcomingDeadlines
                tasks={upcomingTasks}
                onSelectTask={(task) => setSelectedTaskId(task._id)}
              />
            </div>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Activity
                </h2>
                <p className="text-xs text-slate-500">
                  Latest actions recorded by backend services
                </p>
              </div>
              <Link
                to="/activity"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View full log
              </Link>
            </div>

            <ActivityTimeline events={recentActivity} />
          </section>
        </>
      )}

      <TaskDetailModal
        taskId={selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onUpdated={loadDashboard}
      />
    </div>
  );
}

export default DashboardPage;
