import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function CommandPalette() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        if (!user) return;
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [user]);

  if (!open || !user) return null;

  const commands = [
    { label: "Book Appointment", path: "/book", roles: ["patient", "doctor", "admin"] },
    { label: "My Appointments", path: "/my-appointments", roles: ["patient", "doctor", "admin"] },
    { label: "Doctor Panel", path: "/doctor", roles: ["doctor"] },
    { label: "Admin Panel", path: "/admin", roles: ["admin"] },
    { label: "Settings & Account Security", path: "/settings", roles: ["patient", "doctor", "admin"] },
  ].filter(
    (c) =>
      c.roles.includes(role) &&
      c.label.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="modal-card">
        <div className="modal-header modal-header-between">
          <div className="detail-with-icon">
            <Search size={18} />
            <strong>Quick Navigation (Ctrl+K)</strong>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={() => setOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <input
          type="text"
          autoFocus
          className="discovery-input"
          placeholder="Type a page name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="history-list">
          {commands.map((cmd) => (
            <button
              key={cmd.path}
              type="button"
              className="history-item command-item-btn"
              onClick={() => {
                setOpen(false);
                setQuery("");
                navigate(cmd.path);
              }}
            >
              <span>{cmd.label}</span>
              <span className="history-time">{cmd.path}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
