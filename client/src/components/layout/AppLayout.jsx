import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Spinner from '../common/Spinner';
import Header from './Header';
import Sidebar from './Sidebar';

const routeMeta = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Overview of workspace progress, deadlines, and team activity',
  },
  '/projects': {
    title: 'Projects',
    subtitle: 'Organize collaborative workspaces, members, and role permissions',
  },
  '/tasks': {
    title: 'Tasks',
    subtitle: 'Manage priorities, deadlines, assignees, and threaded comments',
  },
  '/kanban': {
    title: 'Kanban Board',
    subtitle: 'Visual drag-and-drop workflow across task lifecycle stages',
  },
  '/analytics': {
    title: 'Productivity Analytics',
    subtitle: 'Database-driven completion trends and priority distribution',
  },
  '/activity': {
    title: 'Activity Log',
    subtitle: 'Chronological audit trail of task and project changes',
  },
  '/profile': {
    title: 'Profile',
    subtitle: 'Manage your account information and password security',
  },
};

/**
 * Shared SaaS shell combining the responsive Sidebar, sticky Header, and main viewport.
 */
function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const currentRoute = routeMeta[pathname] || {
    title: 'Smart Task Management',
    subtitle: 'Full-stack MERN collaborative workspace',
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={currentRoute.title}
          subtitle={currentRoute.subtitle}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Suspense fallback={<Spinner label="Loading page..." />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
