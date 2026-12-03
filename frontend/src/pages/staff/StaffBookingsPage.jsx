
import { useEffect, useState } from "react";
import { RefreshCw, Search, Ticket } from "lucide-react";
import { getBookings } from "../../api";
import "./StaffBookingsPage.css";

const BOOKINGS_PER_PAGE = 10;

function StaffBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  async function loadBookings(isRefresh = false) {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await getBookings();
      setBookings(response.data || []);
    } catch (err) {
      setError(err.message || "Failed to load bookings.");
    } finally {
      setLoading(false);
      setRefreshing(false);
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
    filteredBookings.length / BOOKINGS_PER_PAGE
  );

  const currentPageBookings = filteredBookings.slice(
    (currentPage - 1) * BOOKINGS_PER_PAGE,
    currentPage * BOOKINGS_PER_PAGE
  );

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
    <main className="staff-bookings-page">
      <header className="staff-bookings-header">
        <div>
          <h1>
            <Ticket size={28} />
            Booking Management
          </h1>
          <p>View and monitor confirmed customer bookings.</p>
        </div>

        <button
          type="button"
          className="staff-bookings-refresh"
          onClick={() => loadBookings(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw size={16} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <section className="staff-bookings-summary">
        <article>
          <h3>Total Bookings</h3>
          <p>{bookings.length}</p>
        </article>

        <article>
          <h3>Pending</h3>
          <p>{pendingBookings}</p>
        </article>

        <article>
          <h3>Confirmed</h3>
          <p>{confirmedBookings}</p>
        </article>

        <article>
          <h3>Cancelled</h3>
          <p>{cancelledBookings}</p>
        </article>

        <article>
          <h3>Refunded</h3>
          <p>{refundedBookings}</p>
        </article>
      </section>

      <div className="staff-bookings-toolbar">
        <div className="staff-bookings-search">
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

        <span>{filteredBookings.length} booking(s)</span>
      </div>

      {error && <div className="staff-bookings-error">{error}</div>}

      {loading ? (
        <p className="staff-bookings-message">Loading bookings...</p>
      ) : (
        <div className="staff-bookings-table-wrapper">
          <table className="staff-bookings-table">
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
                  <td colSpan="9" className="staff-bookings-empty">
                    No bookings found.
                  </td>
                </tr>
              ) : (
                currentPageBookings.map((booking) => (
                  <tr key={booking.booking_id}>
                    <td>{booking.booking_code || "—"}</td>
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
                        className={`staff-bookings-status ${String(
                          booking.booking_status || ""
                        ).toLowerCase()}`}
                      >
                        {booking.booking_status || "—"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`staff-bookings-status ${String(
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

      {!loading && totalPages > 0 && (
        <div className="staff-bookings-pagination">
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
  );
}

export default StaffBookingsPage;
