import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import KanbanBoard from '../src/components/kanban/KanbanBoard';
import { AuthProvider } from '../src/context/AuthContext';
import { NotificationProvider } from '../src/context/NotificationContext';
import { ToastProvider } from '../src/context/ToastContext';
import api, { AUTH_TOKEN_KEY } from '../src/services/api';

const socketListeners = {};
const mockSocket = {
  on: vi.fn((event, handler) => {
    socketListeners[event] = handler;
  }),
  off: vi.fn((event) => {
    delete socketListeners[event];
  }),
  disconnect: vi.fn(),
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocket),
}));

vi.mock('../src/services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      defaults: actual.default.defaults,
      interceptors: actual.default.interceptors,
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

function renderWithProviders(initialRoute = '/') {
  return render(
    <ToastProvider>
      <AuthProvider>
        <NotificationProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </NotificationProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

describe('Step 8 – Real-Time Notifications, Analytics & Core Flows', () => {
  const mockUser = {
    _id: 'user-1',
    name: 'Maneesh Dev',
    email: 'maneesh@example.com',
    role: 'member',
    avatarUrl: '',
  };

  const mockProject = {
    _id: 'proj-1',
    name: 'Release v1',
    description: 'Core delivery project',
    status: 'active',
    dueDate: null,
    owner: { _id: 'user-1', name: 'Maneesh Dev', email: 'maneesh@example.com' },
    members: [
      {
        user: { _id: 'user-1', name: 'Maneesh Dev', email: 'maneesh@example.com' },
        role: 'owner',
      },
    ],
  };

  const mockTask = {
    _id: 'task-1',
    title: 'Wire API integration',
    description: 'Connect React pages to Express endpoints',
    status: 'todo',
    priority: 'high',
    deadline: '2020-01-01T00:00:00.000Z',
    isOverdue: true,
    completedAt: null,
    project: { _id: 'proj-1', name: 'Release v1', status: 'active' },
    assignee: { _id: 'user-1', name: 'Maneesh Dev', email: 'maneesh@example.com' },
    createdBy: { _id: 'user-1', name: 'Maneesh Dev', email: 'maneesh@example.com' },
  };

  const mockAnalytics = {
    summary: {
      totalProjects: 1,
      totalTasks: 4,
      completedTasks: 2,
      pendingTasks: 2,
      todoTasks: 1,
      inProgressTasks: 1,
      overdueTasks: 1,
      completionRate: 50,
    },
    onTimeVsLate: { onTime: 3, late: 1, rate: 75 },
    statusDistribution: [
      { key: 'todo', label: 'To Do', count: 1 },
      { key: 'in_progress', label: 'In Progress', count: 1 },
      { key: 'completed', label: 'Completed', count: 2 },
    ],
    priorityDistribution: [
      { key: 'low', label: 'Low', count: 1 },
      { key: 'medium', label: 'Medium', count: 1 },
      { key: 'high', label: 'High', count: 2 },
      { key: 'critical', label: 'Critical', count: 0 },
    ],
    completionTrends: [{ date: '2026-06-05', label: '2026-06-05', count: 2 }],
  };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    Object.keys(socketListeners).forEach((key) => delete socketListeners[key]);
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    renderWithProviders('/projects');

    expect(
      await screen.findByRole('heading', { name: 'Sign in to SmartTask' })
    ).toBeInTheDocument();
  });

  it('registers a user, surfaces API errors, and logs in to Dashboard with aggregation overview', async () => {
    api.post.mockRejectedValueOnce({
      status: 409,
      message: 'An account with this email already exists.',
    });

    renderWithProviders('/register');

    fireEvent.change(await screen.findByLabelText('Full Name'), {
      target: { value: 'Maneesh Dev' },
    });
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'maneesh@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPass1' },
    });
    fireEvent.change(screen.getByLabelText('Confirm Password'), {
      target: { value: 'StrongPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Account' }));

    expect(
      await screen.findByText('An account with this email already exists.')
    ).toBeInTheDocument();

    api.post.mockResolvedValueOnce({
      data: { data: { user: mockUser, token: 'jwt-token-123' } },
    });
    api.get.mockImplementation((url) => {
      if (url === '/analytics/overview') {
        return Promise.resolve({ data: { data: mockAnalytics } });
      }
      if (url === '/projects') {
        return Promise.resolve({
          data: { data: { projects: [mockProject], pagination: { page: 1, totalPages: 1, total: 1 } } },
        });
      }
      if (url === '/tasks') {
        return Promise.resolve({
          data: { data: { tasks: [mockTask], pagination: { page: 1, totalPages: 1, total: 1 } } },
        });
      }
      if (url === '/notifications') {
        return Promise.resolve({
          data: { data: { notifications: [], unreadCount: 0 } },
        });
      }
      if (url.includes('/activity')) {
        return Promise.resolve({
          data: {
            data: {
              logs: [
                {
                  _id: 'log-1',
                  action: 'task_created',
                  actor: { name: 'Maneesh Dev' },
                  summary: 'Created task "Wire API integration"',
                  createdAt: new Date().toISOString(),
                },
              ],
              pagination: { page: 1, totalPages: 1, total: 1 },
            },
          },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
    fireEvent.change(screen.getByLabelText('Email Address'), {
      target: { value: 'maneesh@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPass1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(
      await screen.findByRole(
        'heading',
        { name: /Welcome back, Maneesh Dev/i },
        { timeout: 3000 }
      )
    ).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBe('jwt-token-123');
    expect(
      await screen.findByText(/Created task "Wire API integration"/)
    ).toBeInTheDocument();
  });

  it('handles expired/invalid session on boot and redirects to /login', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'expired-jwt');
    api.get.mockRejectedValueOnce({ status: 401, message: 'Token expired' });

    renderWithProviders('/');

    expect(
      await screen.findByRole('heading', { name: 'Sign in to SmartTask' })
    ).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  it('receives real-time Socket.IO notifications, displays unread badge, and marks/deletes notifications', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'valid-jwt');

    const initialNotification = {
      _id: 'notif-1',
      title: 'Added to project',
      message: 'You were added to Release v1',
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    api.get.mockImplementation((url) => {
      if (url === '/users/me') {
        return Promise.resolve({ data: { data: { user: mockUser } } });
      }
      if (url === '/notifications') {
        return Promise.resolve({
          data: { data: { notifications: [initialNotification], unreadCount: 1 } },
        });
      }
      if (url === '/analytics/overview') {
        return Promise.resolve({ data: { data: mockAnalytics } });
      }
      if (url === '/projects') {
        return Promise.resolve({
          data: { data: { projects: [mockProject], pagination: { page: 1, totalPages: 1, total: 1 } } },
        });
      }
      if (url === '/tasks') {
        return Promise.resolve({
          data: { data: { tasks: [], pagination: { page: 1, totalPages: 1, total: 0 } } },
        });
      }
      if (url.includes('/activity')) {
        return Promise.resolve({
          data: { data: { logs: [], pagination: { page: 1, totalPages: 1, total: 0 } } },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    api.patch.mockImplementation((url) => {
      if (url === '/notifications/notif-1/read') {
        return Promise.resolve({
          data: { data: { notification: { ...initialNotification, isRead: true } } },
        });
      }
      if (url === '/notifications/read-all') {
        return Promise.resolve({ data: { data: { modifiedCount: 1 } } });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    api.delete.mockResolvedValueOnce({ data: { status: 'success' } });

    renderWithProviders('/');

    const badge = await screen.findByTestId('unread-notifications-badge');
    expect(badge).toHaveTextContent('1');

    // Simulate Socket.IO connect first, then incoming notification:new event
    await act(async () => {
      socketListeners.connect?.();
    });

    act(() => {
      socketListeners['notification:new']?.({
        notification: {
          _id: 'notif-2',
          title: 'New task assigned',
          message: 'You were assigned to "Real-time Test"',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      });
    });

    await waitFor(() => {
      expect(screen.getByTestId('unread-notifications-badge')).toHaveTextContent('2');
    });

    // Open bell popover
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('You were added to Release v1')).toBeInTheDocument();
    expect(screen.getAllByText('You were assigned to "Real-time Test"').length).toBeGreaterThanOrEqual(1);

    // Mark one read
    const markReadBtns = screen.getAllByRole('button', { name: 'Mark notification as read' });
    fireEvent.click(markReadBtns[1]);
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/notifications/notif-1/read');
    });

    // Mark all read
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/notifications/read-all');
      expect(screen.queryByTestId('unread-notifications-badge')).not.toBeInTheDocument();
    });

    // Delete notification
    const deleteBtns = screen.getAllByRole('button', { name: 'Delete notification' });
    fireEvent.click(deleteBtns[0]);
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/notifications/notif-2');
    });
  });

  it('connects AnalyticsPage to /api/analytics/overview with project & date filters', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'valid-jwt');

    api.get.mockImplementation((url) => {
      if (url === '/users/me') {
        return Promise.resolve({ data: { data: { user: mockUser } } });
      }
      if (url === '/notifications') {
        return Promise.resolve({ data: { data: { notifications: [], unreadCount: 0 } } });
      }
      if (url === '/projects') {
        return Promise.resolve({
          data: { data: { projects: [mockProject], pagination: { page: 1, totalPages: 1, total: 1 } } },
        });
      }
      if (url === '/analytics/overview') {
        return Promise.resolve({ data: { data: mockAnalytics } });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    renderWithProviders('/analytics');

    expect(await screen.findByText('50%')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('3 on-time · 1 late')).toBeInTheDocument();
    expect(screen.getByText('Task Completion Trends')).toBeInTheDocument();
    expect(screen.getByText('Priority Distribution')).toBeInTheDocument();
    expect(screen.getByText('Task Status Distribution')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Priority'), {
      target: { value: 'high' },
    });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/analytics/overview', {
        params: { priority: 'high' },
      });
    });
  });

  it('creates a project, creates a task, updates status, posts comments, and signs out', async () => {
    localStorage.setItem(AUTH_TOKEN_KEY, 'valid-jwt');

    let projectsDb = [mockProject];
    let tasksDb = [mockTask];
    let commentsDb = [
      {
        _id: 'c-1',
        content: 'Initial review comment',
        author: { _id: 'user-1', name: 'Maneesh Dev' },
        createdAt: new Date().toISOString(),
        isEdited: false,
      },
    ];

    api.get.mockImplementation((url) => {
      if (url === '/users/me') {
        return Promise.resolve({ data: { data: { user: mockUser } } });
      }
      if (url === '/notifications') {
        return Promise.resolve({ data: { data: { notifications: [], unreadCount: 0 } } });
      }
      if (url === '/projects') {
        return Promise.resolve({
          data: { data: { projects: projectsDb, pagination: { page: 1, totalPages: 1, total: projectsDb.length } } },
        });
      }
      if (url === '/projects/proj-1') {
        return Promise.resolve({
          data: { data: { project: projectsDb.find((p) => p._id === 'proj-1'), projectRole: 'owner' } },
        });
      }
      if (url === '/projects/proj-1/activity') {
        return Promise.resolve({
          data: { data: { logs: [], pagination: { page: 1, totalPages: 1, total: 0 } } },
        });
      }
      if (url === '/tasks') {
        return Promise.resolve({
          data: { data: { tasks: tasksDb, pagination: { page: 1, totalPages: 1, total: tasksDb.length } } },
        });
      }
      if (url === '/tasks/task-1') {
        return Promise.resolve({
          data: { data: { task: tasksDb.find((t) => t._id === 'task-1') } },
        });
      }
      if (url === '/tasks/task-1/comments') {
        return Promise.resolve({
          data: { data: { comments: commentsDb, pagination: { page: 1, totalPages: 1, total: commentsDb.length } } },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    api.post.mockImplementation((url, body) => {
      if (url === '/projects') {
        const created = { ...mockProject, _id: 'proj-2', name: body.name };
        projectsDb = [created, ...projectsDb];
        return Promise.resolve({ data: { data: { project: created } } });
      }
      if (url === '/tasks') {
        const created = { ...mockTask, _id: 'task-2', title: body.title };
        tasksDb = [created, ...tasksDb];
        return Promise.resolve({ data: { data: { task: created } } });
      }
      if (url === '/tasks/task-1/comments') {
        const created = {
          _id: 'c-2',
          content: body.content,
          author: { _id: 'user-1', name: 'Maneesh Dev' },
          createdAt: new Date().toISOString(),
          isEdited: false,
        };
        commentsDb = [...commentsDb, created];
        return Promise.resolve({ data: { data: { comment: created } } });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    api.patch.mockImplementation((url, body) => {
      if (url === '/tasks/task-1/status') {
        tasksDb = tasksDb.map((t) =>
          t._id === 'task-1' ? { ...t, status: body.status } : t
        );
        return Promise.resolve({
          data: { data: { task: tasksDb.find((t) => t._id === 'task-1') } },
        });
      }
      return Promise.resolve({ data: { data: {} } });
    });

    renderWithProviders('/projects');

    expect(await screen.findByText('Release v1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'New Project' }));
    fireEvent.change(screen.getByLabelText('Project Name'), {
      target: { value: 'Mobile Sync' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Project' }));

    expect(await screen.findByText('Mobile Sync')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Tasks' }));
    expect(await screen.findByText('Wire API integration')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'New Task' }));
    fireEvent.change(screen.getByLabelText('Task Title'), {
      target: { value: 'Add Integration Tests' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));

    expect(await screen.findByText('Add Integration Tests')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Wire API integration' }));
    expect(await screen.findByText('Initial review comment')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'completed' },
    });
    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/tasks/task-1/status', {
        status: 'completed',
      });
    });

    fireEvent.change(screen.getByLabelText('Write a comment'), {
      target: { value: 'Ready for merge!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(await screen.findByText('Ready for merge!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close modal' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(
      await screen.findByRole('heading', { name: 'Sign in to SmartTask' })
    ).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_TOKEN_KEY)).toBeNull();
  });

  it('renders KanbanBoard columns with real task IDs', () => {
    const onMoveTask = vi.fn();
    render(<KanbanBoard tasks={[mockTask]} onMoveTask={onMoveTask} />);

    expect(screen.getByTestId('kanban-column-todo')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-in_progress')).toBeInTheDocument();
    expect(screen.getByTestId('kanban-column-completed')).toBeInTheDocument();
    expect(screen.getByText('Wire API integration')).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });
});
