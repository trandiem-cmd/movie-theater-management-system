
import { useState } from "react";
import {
  LayoutDashboard,
  CreditCard,
  CalendarClock,
  Ticket,
  ScanLine,
  LogOut,
  Menu,
} from "lucide-react";

import { NavLink } from "react-router-dom";
import "../admin/adminSidebar.css";

function StaffSidebar({ onLogout }) {
 const [sidebarOpen, setSidebarOpen] = useState(
  typeof window !== "undefined" ? window.innerWidth > 700 : true
);
  

  function handleToggle() {
    setSidebarOpen((previous) => !previous);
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
        <NavLink to="/staff/dashboard" title="Dashboard">
          <LayoutDashboard />
          {sidebarOpen && <span>Dashboard</span>}
        </NavLink>

        <NavLink to="/staff/counter-payments" title="Counter Payments">
          <CreditCard />
          {sidebarOpen && <span>Counter Payments</span>}
        </NavLink>

        <NavLink to="/staff/reservations" title="Reservations">
          <CalendarClock />
          {sidebarOpen && <span>Reservations</span>}
        </NavLink>

        <NavLink to="/staff/bookings" title="Bookings">
          <Ticket />
          {sidebarOpen && <span>Bookings</span>}
        </NavLink>

        <NavLink to="/staff/ticket-validation" title="Ticket Validation">
          <ScanLine />
          {sidebarOpen && <span>Ticket Validation</span>}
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

export default StaffSidebar;
