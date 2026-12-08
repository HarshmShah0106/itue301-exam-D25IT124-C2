import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarPlus,
  ClipboardList,
  LogOut,
  Menu,
  ShieldCheck,
  Stethoscope,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function NavBar() {
  const { user, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Hide authenticated navigation bar on the login page or when logged out
  if (location.pathname === "/" || !user) {
    return null;
  }

  function handleLogout() {
    setMobileMenuOpen(false);
    logout();
    navigate("/", { replace: true });
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  const navLinkClass = ({ isActive }) =>
    `nav-link ${isActive ? "nav-link-active" : ""}`;

  return (
    <header className="navbar">
      <div className="navbar-inner container">
        <Link
          to={role === "doctor" ? "/doctor" : "/my-appointments"}
          className="navbar-brand"
          onClick={closeMobileMenu}
        >
          <span className="brand-icon-wrap">
            <Stethoscope size={20} />
          </span>
          <span className="brand-text">
            Medi<span className="brand-accent">Slot</span>
          </span>
        </Link>

        {/* Desktop navigation links */}
        <nav className="navbar-links" aria-label="Primary navigation">
          <NavLink to="/book" className={navLinkClass}>
            <CalendarPlus size={17} />
            <span>Book Appointment</span>
          </NavLink>

          <NavLink to="/my-appointments" className={navLinkClass}>
            <ClipboardList size={17} />
            <span>My Appointments</span>
          </NavLink>

          {role === "doctor" && (
            <NavLink to="/doctor" className={navLinkClass}>
              <ShieldCheck size={17} />
              <span>Doctor Panel</span>
            </NavLink>
          )}
        </nav>

        {/* User info & logout (Desktop) */}
        <div className="navbar-user">
          <div className="user-meta">
            <span className="user-name">{user.name}</span>
            <span className={`role-pill role-pill-${role}`}>
              {role === "doctor" ? "Doctor" : "Patient"}
            </span>
          </div>
          <button
            type="button"
            className="btn-logout"
            onClick={handleLogout}
            aria-label="Logout"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>

        {/* Mobile hamburger button */}
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {/* Collapsible mobile navigation */}
      {mobileMenuOpen && (
        <div className="mobile-drawer">
          <div className="container mobile-drawer-inner">
            <div className="mobile-user-card">
              <div>
                <div className="user-name">{user.name}</div>
                <div className="mobile-user-email">{user.email}</div>
              </div>
              <span className={`role-pill role-pill-${role}`}>
                {role === "doctor" ? "Doctor" : "Patient"}
              </span>
            </div>

            <nav className="mobile-links" aria-label="Mobile navigation">
              <NavLink
                to="/book"
                className={navLinkClass}
                onClick={closeMobileMenu}
              >
                <CalendarPlus size={18} />
                <span>Book Appointment</span>
              </NavLink>

              <NavLink
                to="/my-appointments"
                className={navLinkClass}
                onClick={closeMobileMenu}
              >
                <ClipboardList size={18} />
                <span>My Appointments</span>
              </NavLink>

              {role === "doctor" && (
                <NavLink
                  to="/doctor"
                  className={navLinkClass}
                  onClick={closeMobileMenu}
                >
                  <ShieldCheck size={18} />
                  <span>Doctor Panel</span>
                </NavLink>
              )}
            </nav>

            <button
              type="button"
              className="btn-logout btn-logout-mobile"
              onClick={handleLogout}
            >
              <LogOut size={17} />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
