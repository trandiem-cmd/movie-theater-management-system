import {
  LayoutDashboard,
  CreditCard,
  CalendarClock,
  Ticket,
  ScanLine,
  LogOut,
} from "lucide-react";

import { NavLink } from "react-router-dom";
import "../admin/adminSidebar.css";

function StaffSidebar({ onLogout }) {
  return (
    <aside className="admin-sidebar">
      <h2>Main Menu</h2>

      <nav className="sidebar-links">
        <NavLink to="/staff/dashboard">
          <LayoutDashboard />
          Dashboard
        </NavLink>

        <NavLink to="/staff/counter-payments">
          <CreditCard />
          Counter Payments
        </NavLink>

        <NavLink to="/staff/reservations">
          <CalendarClock />
          Reservations
        </NavLink>

        <NavLink to="/staff/bookings">
          <Ticket />
          Bookings
        </NavLink>

        <NavLink to="/staff/ticket-validation">
          <ScanLine />
          Ticket Validation
        </NavLink>
      </nav>

      <button
        className="logout-button"
        onClick={onLogout}
      >
        <LogOut />
        Log out
      </button>
    </aside>
  );
}

export default StaffSidebar;