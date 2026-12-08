import { useEffect, useState, useCallback } from "react";
import { RefreshCw, Search, CalendarDays, Plus, Ticket, XCircle } from "lucide-react";

import AdminSidebar from "./adminSidebar";
import { useAuth } from "../../context/AuthContext";
import { getAdminBookings, cancelBooking } from "../../api";
import "./BookingManagementPage.css";
import StaffCreateBookingForm from "../staff/StaffCreateBookingForm";

const HELSINKI_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getHelsinkiDateKey(date) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const parts = HELSINKI_DATE_FORMATTER.formatToParts(parsedDate);
  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;

  return `${year}-${month}-${day}`;
}

function addDaysToDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function getPreviousMonth(offset) {
  const todayParts = getHelsinkiDateKey(new Date()).split("-").map(Number);
  const [year, month] = todayParts;

  const date = new Date(Date.UTC(year, month - 1 - offset, 1));
  const monthStart = date.toISOString().slice(0, 10);

  const nextMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  );

  const monthEnd = addDaysToDateKey(
    nextMonth.toISOString().slice(0, 10),
    -1
  );

  const label = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  return {
    value: `month-${monthStart}`,
    start: monthStart,
    end: monthEnd,
    label,
  };
}

function BookingManagementPage() {
  const { logout } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [dateFilter, setDateFilter] = useState("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [showCreateBooking, setShowCreateBooking] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [bookingToCancel, setBookingToCancel] = useState(null);

  const bookingsPerPage = 5;

  const today = getHelsinkiDateKey(new Date());
  const past90DaysStart = addDaysToDateKey(today, -89);

  const monthOptions = [
    getPreviousMonth(1),
    getPreviousMonth(2),
  ];

  const loadBookings = useCallback(async (showLoader = true) => {
  try {
    if (showLoader) setLoading(true);
    setError("");

    const response = await getAdminBookings();
    setBookings(response.data || []);
    setLastUpdated(new Date());
  } catch (err) {
    setError(err.message || "Failed to load bookings.");
  } finally {
    if (showLoader) setLoading(false);
  }
}, []);

useEffect(() => {
  loadBookings();

  // Automatically refresh bookings every 60 seconds to update finished showtime statuses.
  const intervalId = setInterval(() => {
    loadBookings(false);
  }, 60 * 1000);

  return () => clearInterval(intervalId);
}, [loadBookings]);
  
   function handleCancelBooking(booking) {
  setBookingToCancel(booking);
}

async function confirmCancelBooking() {
  if (!bookingToCancel) return;

  try {
    setCancellingId(bookingToCancel.booking_id);
    setError("");

    await cancelBooking(bookingToCancel.booking_id);
    setBookingToCancel(null);
    await loadBookings();
  } catch (err) {
    setError(err.message || "Failed to cancel booking.");
  } finally {
    setCancellingId(null);
  }
}

  // First filter by the showtime date.
  const dateFilteredBookings = bookings.filter((booking) => {
    const showtimeDate = getHelsinkiDateKey(booking.start_time);

    if (!showtimeDate) return false;
    if (dateFilter === "all") {
      return true;
    }
    if (dateFilter === "90days") {
      return showtimeDate >= past90DaysStart && showtimeDate <= today;
    }

    const selectedMonth = monthOptions.find(
      (month) => month.value === dateFilter
    );

    if (selectedMonth) {
      return (
        showtimeDate >= selectedMonth.start &&
        showtimeDate <= selectedMonth.end
      );
    }

    if (dateFilter === "custom") {
      if (
        !customStartDate ||
        !customEndDate ||
        customStartDate > customEndDate
      ) {
        return false;
      }

      return (
        showtimeDate >= customStartDate &&
        showtimeDate <= customEndDate
      );
    }

    return false;
  });

  // Search and status filters apply to the already date-filtered bookings.
  const filteredBookings = dateFilteredBookings.filter((booking) => {
    const searchText = search.trim().toLowerCase();

    const searchableFields = [
      booking.booking_code,
      booking.customer_name,
      booking.customer_email,
      booking.account_email,
      booking.movie_title,
      booking.theater_name,
      booking.room_name,
      booking.booking_status,
      booking.booking_payment_status,
    ];

    const matchesSearch =
      !searchText ||
      searchableFields.some((value) =>
        String(value ?? "").toLowerCase().includes(searchText)
      );

    const matchesStatus =
      statusFilter === "all" ||
      String(booking.booking_status || "").toLowerCase() === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.ceil(
    filteredBookings.length / bookingsPerPage
  );

  const startIndex = (currentPage - 1) * bookingsPerPage;

  const currentBookings = filteredBookings.slice(
    startIndex,
    startIndex + bookingsPerPage
  );

  // Summary cards use the date-filtered bookings only.
  const totalBookingsCount = dateFilteredBookings.length;

  const pendingBookings = dateFilteredBookings.filter(
    (booking) =>
      String(booking.booking_status || "").toLowerCase() === "pending"
  ).length;

  const confirmedBookings = dateFilteredBookings.filter(
    (booking) =>
      String(booking.booking_status || "").toLowerCase() === "confirmed"
  ).length;

  const cancelledBookings = dateFilteredBookings.filter(
    (booking) =>
      String(booking.booking_status || "").toLowerCase() === "cancelled"
  ).length;

  const selectedMonth = monthOptions.find(
    (month) => month.value === dateFilter
  );

  let dateRangeLabel = "Past 90 Days";

  if (selectedMonth) {
    dateRangeLabel = selectedMonth.label;
  } else if (dateFilter === "custom") {
    dateRangeLabel =
      customStartDate && customEndDate
        ? `${customStartDate} – ${customEndDate}`
        : "Custom date range";
  }

  function selectDateFilter(value) {
    setDateFilter(value);
    setCurrentPage(1);
  }

  function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-GB", {
      timeZone: "Europe/Helsinki",
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function formatAmount(amount) {
    return new Intl.NumberFormat("fi-FI", {
      style: "currency",
      currency: "EUR",
    }).format(Number(amount || 0));
  }

  function formatBookingStatus(status) {
  if (String(status || "").toLowerCase() === "showtime_over") {
    return "Showtime Over";
  }

  return status || "—";
}

  function getCustomerName(booking) {
    return (
      booking.customer_name ||
      booking.customer_email ||
      booking.account_email ||
      "Guest customer"
    );
  }

 return (
  <div className="admin-page">
    <div className="page-container">
      <div className="admin-layout">
        <AdminSidebar onLogout={logout} />

        <main className="booking-management">
        <div className="booking-header">
  <div className="booking-header-title">
    <div className="booking-title-row">
      <Ticket size={34} />
      <h1>Booking Management</h1>
    </div>

    <p>View and monitor customer bookings.</p>
  </div>

            <div className="booking-header-actions">
              <button
                type="button"
                className="booking-create-button"
                onClick={() => setShowCreateBooking(true)}
              >
                <Plus size={16} />
                Create Booking
              </button>

              <button
                type="button"
                className="booking-refresh-button"
                onClick={loadBookings}
                disabled={loading}
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>
          </div>

          {/* Summary cards */}
        <section className="booking-summary-section">
          <div className="booking-summary-cards">
            <article className="booking-summary-card">
              <h3>Total Bookings</h3>
              <p>{totalBookingsCount}</p>
            </article>

            <article className="booking-summary-card">
              <h3>Pending</h3>
              <p>{pendingBookings}</p>
            </article>

            <article className="booking-summary-card">
              <h3>Confirmed</h3>
              <p>{confirmedBookings}</p>
            </article>

            <article className="booking-summary-card">
              <h3>Cancelled</h3>
              <p>{cancelledBookings}</p>
            </article>
          </div>
        </section>
          {/* Date filters */}
          <section className="booking-date-filter">
            <button
              type="button"
              className={`booking-date-button ${
                dateFilter === "all" ? "active" : ""
              }`}
              onClick={() => selectDateFilter("all")}
            >
              ALL
            </button>
            <button
              type="button"
              className={`booking-date-button ${
                dateFilter === "90days" ? "active" : ""
              }`}
              onClick={() => selectDateFilter("90days")}
            >
              Past 90 Days
            </button>

            {monthOptions.map((month) => (
              <button
                type="button"
                key={month.value}
                className={`booking-date-button ${
                  dateFilter === month.value ? "active" : ""
                }`}
                onClick={() => selectDateFilter(month.value)}
              >
                {month.label}
              </button>
            ))}

            <button
              type="button"
              className={`booking-date-button ${
                dateFilter === "custom" ? "active" : ""
              }`}
              onClick={() => selectDateFilter("custom")}
            >
              <CalendarDays size={16} />
              Customize date
            </button>
          </section>

          {dateFilter === "custom" && (
            <div className="booking-custom-date">
              <label>
                From
                <input
                  type="date"
                  value={customStartDate}
                  max={customEndDate || undefined}
                  onChange={(event) => {
                    setCustomStartDate(event.target.value);
                    setCurrentPage(1);
                  }}
                />
              </label>

              <label>
                To
                <input
                  type="date"
                  value={customEndDate}
                  min={customStartDate || undefined}
                  onChange={(event) => {
                    setCustomEndDate(event.target.value);
                    setCurrentPage(1);
                  }}
                />
              </label>
            </div>
          )}

          <div className="booking-toolbar">
            <div className="booking-search">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search bookings..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <select
              className="booking-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="showtime_over">Showtime Over</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {lastUpdated && (
          <p className="booking-last-updated">
            Last updated:{" "}
            {lastUpdated.toLocaleString("en-GB", {
              timeZone: "Europe/Helsinki",
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        )}

          {error && <div className="booking-error">{error}</div>}

          {loading ? (
            <p className="booking-message">Loading bookings...</p>
          ) : (
            <div className="booking-table-container">
              <table className="booking-table">
                <thead>
                  <tr>
                    <th>Booking Code</th>
                    <th>Customer</th>
                    <th>Movie</th>
                    <th>Showtime</th>
                    <th>Room / Theater</th>
                    <th>Amount</th>
                    <th>Booking Status</th>
                    <th>Payment Status</th>
                    <th>Tickets</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredBookings.length === 0 ? (
                    <tr>
                      <td colSpan="10" className="booking-empty">
                        {dateFilter === "custom" &&
                        (!customStartDate || !customEndDate)
                          ? "Choose both dates to view bookings."
                          : "No bookings found."}
                      </td>
                    </tr>
                  ) : (
                    currentBookings.map((booking) => (
                      <tr key={booking.booking_id}>
                        <td>{booking.booking_code}</td>

                        <td>{getCustomerName(booking)}</td>

                        <td>{booking.movie_title || "—"}</td>

                        <td>{formatDate(booking.start_time)}</td>

                        <td>
                          {booking.room_name || "—"}
                          <br />
                          <small>{booking.theater_name || ""}</small>
                        </td>

                        <td>{formatAmount(booking.total_amount)}</td>

                        <td>
                          <span
                            className={`booking-status ${String(
                              booking.booking_status || ""
                            ).toLowerCase()}`}
                          >
                            {formatBookingStatus(booking.booking_status)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`booking-status ${String(
                              booking.booking_payment_status || ""
                            ).toLowerCase()}`}
                          >
                            {booking.booking_payment_status || "—"}
                          </span>
                        </td>

                        <td>{booking.ticket_count ?? 0}</td>


<td>
  {["pending", "confirmed"].includes(
    String(booking.booking_status || "").toLowerCase()
  ) ? (
    <button
      type="button"
      className="booking-cancel-button"
      onClick={() => handleCancelBooking(booking)}
      disabled={cancellingId === booking.booking_id}
    >
      <XCircle size={15} />
      {cancellingId === booking.booking_id
        ? "Cancelling..."
        : "Cancel"}
    </button>
  ) : String(booking.booking_status || "").toLowerCase() ===
    "cancelled" ? (
    <span className="booking-cancelled-label">
      Cancelled
    </span>
  ) : (
    "—"
  )}
</td>

                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {filteredBookings.length > 0 && (
            <div className="booking-pagination">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => page - 1)}
                disabled={currentPage === 1}
              >
                Previous
              </button>

              <span>
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage((page) => page + 1)}
                disabled={currentPage >= totalPages}
              >
                Next
              </button>
            </div>
          )}
          {bookingToCancel && (
  <div className="staff-cancel-overlay">
    <div
      className="staff-cancel-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-cancel-title"
    >
      <div className="staff-cancel-icon">
        <XCircle size={30} />
      </div>

      <h2 id="staff-cancel-title">Cancel Booking?</h2>

      <p>
        Are you sure you want to cancel booking{" "}
        <strong>{bookingToCancel.booking_code}</strong>?
      </p>

      {String(
        bookingToCancel.booking_payment_status || ""
      ).toLowerCase() === "paid" && (
        <div className="staff-cancel-warning">
          This booking has already been paid for. Cancelling it
          will NOT automatically refund the customer.
        </div>
      )}

      <div className="staff-cancel-actions">
        <button
          type="button"
          className="staff-cancel-back"
          onClick={() => setBookingToCancel(null)}
          disabled={cancellingId !== null}
        >
          Go Back
        </button>

        <button
          type="button"
          className="staff-cancel-confirm"
          onClick={confirmCancelBooking}
          disabled={cancellingId !== null}
        >
          {cancellingId !== null ? "Cancelling..." : "Cancel Booking"}
        </button>
      </div>
    </div>
  </div>
)}

          {showCreateBooking && (
            <StaffCreateBookingForm
              onClose={() => setShowCreateBooking(false)}
              onCreated={async () => {
                setShowCreateBooking(false);
                setCurrentPage(1);
                await loadBookings();
              }}
            />
          )}
        </main>
      </div>
    </div>
  </div>
  );
}

export default BookingManagementPage;