import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, Loader2, Radio, Trash2 } from 'lucide-react';
import { useNotifications } from '../../hooks/useNotifications';
import { useToast } from '../../hooks/useToast';

/**
 * Interactive real-time notification dropdown powered by Socket.IO & /api/notifications.
 */
function NotificationPopover({ isOpen, onClose }) {
  const containerRef = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const {
    notifications,
    unreadCount,
    loading,
    error,
    connected,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleMarkRead = async (id) => {
    try {
      await markAsRead(id);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead();
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleOpenTarget = async (item) => {
    if (!item.isRead) {
      handleMarkRead(item._id);
    }
    const projectId = item.project?._id || item.project;
    if (projectId) {
      onClose();
      navigate(`/projects/${projectId}`);
    }
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Notifications panel"
      className="absolute top-12 right-0 z-50 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:w-96"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-900">
            Notifications
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
              connected
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Radio className="h-2.5 w-2.5" />
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {loading && notifications.length === 0 ? (
        <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          Loading notifications...
        </div>
      ) : error ? (
        <div className="px-4 py-6 text-center text-xs text-rose-600">
          {error.message || 'Failed to load notifications.'}
        </div>
      ) : notifications.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <Bell className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-xs font-medium text-slate-700">
            No notifications yet
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Real-time task assignments, comments, and project updates will appear here.
          </p>
        </div>
      ) : (
        <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
          {notifications.map((item) => (
            <li
              key={item._id}
              className={`flex items-start justify-between gap-2.5 px-4 py-3 transition-colors ${
                item.isRead ? 'bg-white' : 'bg-indigo-50/40'
              }`}
            >
              <button
                type="button"
                onClick={() => handleOpenTarget(item)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center gap-1.5">
                  {!item.isRead && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                  )}
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {item.title}
                  </p>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                  {item.message}
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                {!item.isRead && (
                  <button
                    type="button"
                    aria-label="Mark notification as read"
                    onClick={() => handleMarkRead(item._id)}
                    className="rounded p-1 text-slate-400 hover:bg-white hover:text-indigo-600"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete notification"
                  onClick={() => handleDelete(item._id)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default NotificationPopover;
