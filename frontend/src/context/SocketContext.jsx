import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";
import { apiGet, apiPatch } from "../services/api";

const SocketContext = createContext(null);

function getSocketBaseUrl() {
  const apiUrl =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
  return apiUrl.replace(/\/api\/v1\/?$/, "");
}

export function SocketProvider({ children }) {
  const { token, logout } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState("offline");
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await apiGet("/notifications", { token });
      setNotifications(res?.data?.notifications || []);
      setUnreadCount(res?.data?.unreadCount || 0);
    } catch (err) {
      if (err?.status === 401) {
        logout();
      }
    }
  }, [token, logout]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      setConnectionStatus("offline");
      return;
    }

    const socketInstance = io(getSocketBaseUrl(), {
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1500,
    });

    socketInstance.on("connect", () => {
      setConnectionStatus("connected");
    });

    socketInstance.on("reconnect_attempt", () => {
      setConnectionStatus("reconnecting");
    });

    socketInstance.on("disconnect", () => {
      setConnectionStatus("offline");
    });

    socketInstance.on("connect_error", () => {
      setConnectionStatus("offline");
    });

    socketInstance.on("notification:new", (notification) => {
      if (!notification) return;
      setNotifications((prev) => [notification, ...prev].slice(0, 30));
      setUnreadCount((c) => c + 1);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
      setSocket(null);
      setConnectionStatus("offline");
    };
  }, [token]);

  const markAsRead = useCallback(
    async (notificationId) => {
      if (!token) return;
      try {
        await apiPatch(`/notifications/${notificationId}/read`, undefined, {
          token,
        });
        setNotifications((prev) =>
          prev.map((n) =>
            n._id === notificationId ? { ...n, isRead: true } : n
          )
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore transient error
      }
    },
    [token]
  );

  const markAllAsRead = useCallback(async () => {
    if (!token) return;
    try {
      await apiPatch("/notifications/read-all", undefined, { token });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error
    }
  }, [token]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connectionStatus,
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        refreshNotifications,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error("useSocket must be used within a SocketProvider");
  }
  return ctx;
}
