import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import {
  deleteNotification as deleteNotificationApi,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

export const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { isAuthenticated, token } = useAuth();
  const toast = useToast();
  const socketRef = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [connected, setConnected] = useState(false);

  const refreshNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listNotifications({ limit: 30 });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setNotifications([]);
      setUnreadCount(0);
      setConnected(false);
      return undefined;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || undefined;
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    socketRef.current = socket;

    let hasConnectedOnce = false;

    const handleConnect = () => {
      setConnected(true);
      if (hasConnectedOnce) {
        refreshNotifications();
      }
      hasConnectedOnce = true;
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleNewNotification = ({ notification }) => {
      if (!notification?._id) return;
      setNotifications((prev) => {
        if (prev.some((item) => item._id === notification._id)) {
          return prev;
        }
        return [notification, ...prev].slice(0, 30);
      });
      setUnreadCount((prev) => prev + (notification.isRead ? 0 : 1));
      toast.info(notification.message);
    };

    const handleNotificationRead = ({ notificationId }) => {
      setNotifications((prev) =>
        prev.map((item) =>
          item._id === notificationId ? { ...item, isRead: true } : item
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    };

    const handleAllRead = () => {
      setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    };

    const handleDeleted = ({ notificationId }) => {
      setNotifications((prev) => {
        const target = prev.find((item) => item._id === notificationId);
        if (target && !target.isRead) {
          setUnreadCount((count) => Math.max(0, count - 1));
        }
        return prev.filter((item) => item._id !== notificationId);
      });
    };

    socket.off('connect', handleConnect);
    socket.off('disconnect', handleDisconnect);
    socket.off('notification:new', handleNewNotification);
    socket.off('notification:read', handleNotificationRead);
    socket.off('notification:all_read', handleAllRead);
    socket.off('notification:deleted', handleDeleted);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('notification:new', handleNewNotification);
    socket.on('notification:read', handleNotificationRead);
    socket.on('notification:all_read', handleAllRead);
    socket.on('notification:deleted', handleDeleted);

    refreshNotifications();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('notification:new', handleNewNotification);
      socket.off('notification:read', handleNotificationRead);
      socket.off('notification:all_read', handleAllRead);
      socket.off('notification:deleted', handleDeleted);
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [isAuthenticated, token, refreshNotifications, toast]);

  const markAsRead = useCallback(
    async (notificationId) => {
      const updated = await markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((item) => (item._id === notificationId ? updated : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      return updated;
    },
    []
  );

  const markAllAsRead = useCallback(async () => {
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
  }, []);

  const deleteNotification = useCallback(async (notificationId) => {
    await deleteNotificationApi(notificationId);
    setNotifications((prev) => {
      const target = prev.find((item) => item._id === notificationId);
      if (target && !target.isRead) {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
      return prev.filter((item) => item._id !== notificationId);
    });
  }, []);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      loading,
      error,
      connected,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      deleteNotification,
    }),
    [
      notifications,
      unreadCount,
      loading,
      error,
      connected,
      refreshNotifications,
      markAsRead,
      markAllAsRead,
      deleteNotification,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}
