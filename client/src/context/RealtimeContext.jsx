import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, socketUrl } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const RealtimeContext = createContext(null);

export function RealtimeProvider({ children }) {
  const { token, user, ready } = useAuth();
  const { toast } = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    if (!ready) return undefined;
    const s = io(socketUrl, {
      auth: { token: token || undefined },
      transports: ['websocket', 'polling'],
      reconnectionDelayMax: 8000,
    });
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('notify', (n) => {
      setNotifications((list) => [n, ...list].slice(0, 30));
      setUnread((u) => u + 1);
      toastRef.current(n.text, { type: 'info' });
    });
    setSocket(s);
    return () => {
      s.removeAllListeners();
      s.close();
      setConnected(false);
    };
  }, [token, ready]);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const d = await api('/notifications');
      setNotifications(d.notifications);
      setUnread(d.unread);
    } catch {
      /* non-blocking */
    }
  }, [user]);

  useEffect(() => {
    if (user) refreshNotifications();
    else {
      setNotifications([]);
      setUnread(0);
    }
  }, [user, refreshNotifications]);

  const markAllRead = useCallback(async () => {
    setUnread(0);
    setNotifications((l) => l.map((n) => ({ ...n, read: true })));
    try {
      await api('/notifications/read-all', { method: 'POST' });
    } catch {
      /* non-blocking */
    }
  }, []);

  const value = useMemo(
    () => ({ socket, connected, notifications, unread, markAllRead, refreshNotifications }),
    [socket, connected, notifications, unread, markAllRead, refreshNotifications]
  );
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export const useRealtime = () => useContext(RealtimeContext);

/** Subscribe to a socket event for the lifetime of a component. */
export function useSocketEvent(event, handler) {
  const { socket } = useRealtime();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return undefined;
    const fn = (...args) => ref.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}
