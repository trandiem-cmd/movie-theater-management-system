
import { useEffect, useState } from "react";
import {
  CreditCard,
  CalendarClock,
  TicketCheck,
  Ticket,
  ScanLine,
} from "lucide-react";

import { Link } from "react-router-dom";
import {
  getReservations,
  getCounterPayments,
  getValidatedTicketsToday,
} from "../../api";
import "./StaffDashboardPage.css";

function StaffDashboardPage() {
  const [pendingPayments, setPendingPayments] = useState(null);
  const [activeReservations, setActiveReservations] = useState(null);
  const [validatedTicketsToday, setValidatedTicketsToday] = useState(null);
  const [error, setError] = useState("");

  // Load real dashboard statistics.
  useEffect(() => {
    let cancelled = false;
    let requestRunning = false;

    async function loadStatistics() {
      if (requestRunning) return;

      requestRunning = true;

      try {
        const [reservations, payments, validatedTickets] = await Promise.allSettled([
          getReservations(),
          getCounterPayments(),
          getValidatedTicketsToday(),
        ]);

        if (cancelled) return;

        if (reservations.status === "fulfilled") {
          setActiveReservations(
            reservations.value.data.filter(
              (reservation) => reservation.status === "active"
            ).length
          );
        } else {
          setActiveReservations(null);
        }

        if (payments.status === "fulfilled") {
          setPendingPayments(
            payments.value.data.filter(
              (payment) => payment.status === "pending"
            ).length
          );
        } else {
          setPendingPayments(null);
        }

        if (validatedTickets.status === "fulfilled") {
          setValidatedTicketsToday(validatedTickets.value.count);
        } else {
           setValidatedTicketsToday(null);
        }

        if (
          reservations.status === "rejected" ||
          payments.status === "rejected" ||
          validatedTickets.status === "rejected"
        ) {
          setError("Some dashboard statistics could not be loaded.");
        } else {
          setError("");
        }
      } catch (error) {
        if (!cancelled) {
          setError("Failed to load dashboard statistics.");
        }
      } finally {
        requestRunning = false;
      }
    }

    loadStatistics();

    // Refresh dashboard statistics every 30 seconds.
    const interval = setInterval(loadStatistics, 30000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="staff-dashboard">
      <h1>Staff Dashboard</h1>

<p className="staff-dashboard-subtitle">
  Welcome back, riostaff
</p>

<p className="staff-dashboard-description">
  Manage daily cinema operations and customer bookings.
</p>

      {error && (
        <p className="staff-dashboard-error" role="alert">
          {error}
        </p>
      )}

      {/* Statistics */}
      <div className="staff-stat-grid">
        <div className="staff-stat-card">
          <CreditCard />
          <h3>Pending Counter Payments</h3>
          <h2>{pendingPayments ?? "—"}</h2>
          <p>Awaiting payment</p>
        </div>

        <div className="staff-stat-card">
          <CalendarClock />
          <h3>Active Reservations</h3>
          <h2>{activeReservations ?? "—"}</h2>
          <p>Currently held reservations</p>
        </div>

        <div className="staff-stat-card">
          <TicketCheck />
          <h3>Validated Tickets Today</h3>
          <h2>{validatedTicketsToday ?? "—"}</h2>
          <p>Tickets validated today</p>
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
