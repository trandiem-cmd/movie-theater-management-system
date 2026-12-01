import {
  CreditCard,
  CalendarClock,
  TicketCheck,
  Ticket,
  ScanLine,
} from "lucide-react";

import { Link } from "react-router-dom";
import "./StaffDashboardPage.css";

function StaffDashboardPage() {
  return (
    <div className="staff-dashboard">
      <h1>Staff Dashboard</h1>
      <p className="staff-dashboard-subtitle">
        Manage daily cinema operations and customer bookings.
      </p>

      {/* Statistics */}
      <div className="staff-stat-grid">
        <div className="staff-stat-card">
          <CreditCard />
          <h3>Pending Counter Payments</h3>
          <h2>24</h2>
          <p>Awaiting payment</p>
        </div>

        <div className="staff-stat-card">
          <CalendarClock />
          <h3>Active Reservations</h3>
          <h2>12</h2>
          <p>Currently held reservations</p>
        </div>

        <div className="staff-stat-card">
          <TicketCheck />
          <h3>Validated Tickets Today</h3>
          <h2>5</h2>
          <p>Successfully validated</p>
        </div>
      </div>

      {/* Quick Actions */}
      <section className="staff-quick-actions">
        <h2>Quick Actions</h2>

        <div className="staff-action-grid">
          <Link to="/staff/bookings">
            <Ticket />
            View Bookings
          </Link>

          <Link to="/staff/ticket-validation">
            <ScanLine />
            Validate Tickets
          </Link>

          <Link to="/staff/reservations">
            <CalendarClock />
            View Reservations
          </Link>

          <Link to="/staff/counter-payments">
            <CreditCard />
            Confirm Counter Payment
          </Link>
        </div>
      </section>
    </div>
  );
}

export default StaffDashboardPage;