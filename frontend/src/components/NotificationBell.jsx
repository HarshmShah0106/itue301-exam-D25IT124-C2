import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useSocket } from "../context/SocketContext";

function formatNotifTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function NotificationBell() {
  const {
    connectionStatus,
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
  } = useSocket();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEsc(e) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <div className="notif-wrapper" ref={wrapRef}>
      <span
        className={`conn-indicator conn-${connectionStatus}`}
        title={`Live updates: ${connectionStatus}`}
      >
        <span className="conn-dot" />
        <span className="conn-label">{connectionStatus}</span>
      </span>

      <button
        type="button"
        className="notif-bell-btn"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="notif-badge">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown" role="menu">
          <div className="notif-dropdown-header">
            <strong>Notifications</strong>
            {unreadCount > 0 && (
              <button
                type="button"
                className="notif-mark-all"
                onClick={markAllAsRead}
              >
                <CheckCheck size={14} />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="notif-list">
            {notifications.length === 0 ? (
              <div className="notif-empty">No notifications yet.</div>
            ) : (
              notifications.slice(0, 8).map((n) => (
                <div
                  key={n._id}
                  className={`notif-item ${n.isRead ? "" : "notif-unread"}`}
                >
                  <div className="notif-item-top">
                    <strong>{n.title}</strong>
                    <span className="notif-time">
                      {formatNotifTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="notif-msg">{n.message}</p>
                  {!n.isRead && (
                    <button
                      type="button"
                      className="notif-mark-btn"
                      onClick={() => markAsRead(n._id)}
                    >
                      Mark as Read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
