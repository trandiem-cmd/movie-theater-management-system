import { useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";

import AdminSidebar from "./adminSidebar";
import { useAuth } from "../../context/AuthContext";
import { getAdminBookings } from "../../api";
import "./BookingManagementPage.css";

function BookingManagementPage() {
  const { logout } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const bookingsPerPage = 5;

  async function loadBookings() {
    try {
      setLoading(true);
      setError("");

      const response = await getAdminBookings();
      setBookings(response.data || []);
    } catch (err) {
      setError(err.message || "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

    const filteredBookings = bookings.filter((booking) => {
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
    const totalBookingsCount = bookings.length;

    const pendingBookings = bookings.filter(
      (booking) =>
        String(booking.booking_status || "").toLowerCase() === "pending"
    ).length;

    const confirmedBookings = bookings.filter(
      (booking) =>
        String(booking.booking_status || "").toLowerCase() === "confirmed"
    ).length;

    const cancelledBookings = bookings.filter(
      (booking) =>
        String(booking.booking_status || "").toLowerCase() === "cancelled"
    ).length;

    const refundedBookings = bookings.filter(
      (booking) =>
        String(booking.booking_status || "").toLowerCase() === "refunded"
    ).length;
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

  function getCustomerName(booking) {
    return (
      booking.customer_name ||
      booking.customer_email ||
      booking.account_email ||
      "Guest customer"
    );
  }

  return (
    <div className="page-container">
    <div className="admin-layout">
      <AdminSidebar onLogout={logout} />

      <main className="booking-management">
        <div className="booking-header">
          <div>
            <h1>Booking Management</h1>
            <p>View and monitor customer bookings.</p>
          </div>

          <button
            className="booking-refresh-button"
            onClick={loadBookings}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <section className="booking-summary-cards">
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

          <article className="booking-summary-card">
            <h3>Refunded</h3>
            <p>{refundedBookings}</p>
          </article>
        </section>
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
        <option value="cancelled">Cancelled</option>
        <option value="refunded">Refunded</option>
        </select>
          <span>
            {filteredBookings.length} booking(s)
          </span>
        </div>

        {error && (
          <div className="booking-error">
            {error}
          </div>
        )}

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
                </tr>
              </thead>

              <tbody>
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="booking-empty">
                      No bookings found.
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
                          {booking.booking_status || "—"}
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
      </main>
    </div>
    </div>
  );
}

export default BookingManagementPage;
