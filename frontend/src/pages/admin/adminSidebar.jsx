
import { useState } from "react";
import {
  LayoutDashboard,
  Clapperboard,
  Building2,
  Armchair,
  CalendarDays,
  Ticket,
  ChartColumn,
  Users,
  LogOut,
  Tags,
  CreditCard,
  BriefcaseBusiness,
  Menu,
} from "lucide-react";

import { NavLink } from "react-router-dom";
import "./adminSidebar.css";

function AdminSidebar({ onLogout, isOpen, onToggle }) {
 const [internalOpen, setInternalOpen] = useState(() => {
  if (typeof window === "undefined") return true;

  const savedState = sessionStorage.getItem("adminSidebarOpen");

  return savedState !== null
    ? savedState === "true"
    : window.innerWidth > 700;
});

  const isControlled = typeof isOpen === "boolean";
  const sidebarOpen = isControlled ? isOpen : internalOpen;

  function handleToggle() {
    if (isControlled) {
      onToggle?.();
    } else {
     setInternalOpen((previous) => {
  const nextState = !previous;
  sessionStorage.setItem("adminSidebarOpen", String(nextState));
  return nextState;
});
    }
  }

  return (
    <aside
      className={`admin-sidebar ${sidebarOpen ? "expanded" : "collapsed"}`}
    >
      <div className="sidebar-header">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={handleToggle}
          aria-label="Toggle sidebar"
        >
          <Menu size={22} />
        </button>

        {sidebarOpen && <h2>Main Menu</h2>}
      </div>

      <nav className="sidebar-links">
        <NavLink to="/admin/dashboard" title="Dashboard">
          <LayoutDashboard />
          {sidebarOpen && <span>Dashboard</span>}
        </NavLink>

        <NavLink to="/admin/movies" title="Movies">
          <Clapperboard />
          {sidebarOpen && <span>Movies</span>}
        </NavLink>

        <NavLink to="/admin/theaters" title="Theaters">
          <Building2 />
          {sidebarOpen && <span>Theaters</span>}
        </NavLink>

        <NavLink to="/admin/seats" title="Seats">
          <Armchair />
          {sidebarOpen && <span>Seats</span>}
        </NavLink>

        <NavLink to="/admin/showtimes" title="Showtimes">
          <CalendarDays />
          {sidebarOpen && <span>Showtimes</span>}
        </NavLink>

        <NavLink to="/admin/reservations" title="Reservations">
          <CalendarDays />
          {sidebarOpen && <span>Reservations</span>}
        </NavLink>

        <NavLink to="/admin/bookings" title="Bookings">
          <Ticket />
          {sidebarOpen && <span>Bookings</span>}
        </NavLink>

        <NavLink to="/admin/corporate-bookings" title="Corporate Bookings">
          <BriefcaseBusiness />
          {sidebarOpen && <span>Corporate Bookings</span>}
        </NavLink>

        <NavLink to="/admin/counter-payments" title="Counter Payments">
          <CreditCard />
          {sidebarOpen && <span>Counter Payments</span>}
        </NavLink>

        <NavLink to="/admin/ticket-validation" title="Ticket Validation">
          <Ticket />
          {sidebarOpen && <span>Ticket Validation</span>}
        </NavLink>

        <NavLink to="/admin/pricing-policies" title="Pricing Policies">
          <Tags />
          {sidebarOpen && <span>Pricing Policies</span>}
        </NavLink>

        <NavLink to="/admin/reports" title="Reports">
          <ChartColumn />
          {sidebarOpen && <span>Reports</span>}
        </NavLink>

        <NavLink to="/admin/users" title="Users">
          <Users />
          {sidebarOpen && <span>Users</span>}
        </NavLink>
      </nav>

      <button
        type="button"
        className="logout-button"
        onClick={onLogout}
        title="Log out"
      >
        <LogOut />
        {sidebarOpen && <span>Log out</span>}
      </button>
    </aside>
  );
}

export default AdminSidebar;
