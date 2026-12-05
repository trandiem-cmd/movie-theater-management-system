
import { useEffect, useState } from "react";
import {
  RefreshCw,
  Search,
  Ticket,
  XCircle,
  Plus,
  X,
} from "lucide-react";

import {
  getBookings,
  cancelBooking,
  getMovies,
  getMovieShowtimes,
  getShowtimeSeats,
  createStaffReservation,
  createBooking,
  cancelReservation,
} from "../../api";

import SeatMap from "../../components/seat/SeatMap";
import "./StaffBookingsPage.css";

const BOOKINGS_PER_PAGE = 10;
const MAX_TICKETS = 6;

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

function getResponseData(response) {
  return response?.data ?? response;
}

function StaffBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [cancellingId, setCancellingId] = useState(null);

  const [showCreateBooking, setShowCreateBooking] = useState(false);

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

  async function handleCancelBooking(booking) {
    const isPaid =
      String(booking.booking_payment_status || "").toLowerCase() === "paid";

    const message = isPaid
      ? "This booking has already been paid for. Cancelling it will NOT automatically refund the customer. Do you want to continue?"
      : "Are you sure you want to cancel this booking?";

    if (!window.confirm(message)) return;

    try {
      setCancellingId(booking.booking_id);
      setError("");

      await cancelBooking(booking.booking_id);
      await loadBookings(true);
    } catch (err) {
      setError(err.message || "Failed to cancel booking.");
    } finally {
      setCancellingId(null);
    }
  }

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
          <p>View and manage customer bookings.</p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="staff-bookings-create-button"
            onClick={() => setShowCreateBooking(true)}
          >
            <Plus size={16} />
            Create Booking
          </button>

          <button
            type="button"
            className="staff-bookings-refresh"
            onClick={() => loadBookings(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw size={16} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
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
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan="10" className="staff-bookings-empty">
                    No bookings found.
                  </td>
                </tr>
              ) : (
                currentPageBookings.map((booking) => {
                  const status = String(
                    booking.booking_status || ""
                  ).toLowerCase();

                  const canCancel = ["pending", "confirmed"].includes(status);

                  return (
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
                        <span className={`staff-bookings-status ${status}`}>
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
                      <td>
                        {canCancel ? (
                          <button
                            type="button"
                            className="staff-booking-cancel-button"
                            onClick={() => handleCancelBooking(booking)}
                            disabled={cancellingId === booking.booking_id}
                          >
                            <XCircle size={15} />
                            {cancellingId === booking.booking_id
                              ? "Cancelling..."
                              : "Cancel"}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })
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

      {showCreateBooking && (
        <StaffCreateBookingForm
          onClose={() => setShowCreateBooking(false)}
          onCreated={async () => {
            setShowCreateBooking(false);
            setCurrentPage(1);
            setStatusFilter("all");
            setSearch("");
            await loadBookings(true);
          }}
        />
      )}
    </main>
  );
}

function StaffCreateBookingForm({ onClose, onCreated }) {
  const [movies, setMovies] = useState([]);
  const [showtimes, setShowtimes] = useState([]);
  const [seats, setSeats] = useState([]);
  const [wheelchairSpaces, setWheelchairSpaces] = useState([]);

  const [customerEmail, setCustomerEmail] = useState("");
  const [selectedMovie, setSelectedMovie] = useState("");
  const [selectedShowtime, setSelectedShowtime] = useState("");
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [selectedWheelchairSpaces, setSelectedWheelchairSpaces] =
    useState([]);

  const [childQuantity, setChildQuantity] = useState(0);

  const [moviesLoading, setMoviesLoading] = useState(true);
  const [showtimesLoading, setShowtimesLoading] = useState(false);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");

  const basePrice = Number(
    showtimes.find(
      (showtime) =>
        String(showtime.showtime_id) === String(selectedShowtime)
    )?.base_price || 0
  );

  const regularQuantity = selectedSeats.length - childQuantity;
  const wheelchairQuantity = selectedWheelchairSpaces.length;

  const totalQuantity =
    regularQuantity + childQuantity + wheelchairQuantity;

  const totalPrice =
    regularQuantity * basePrice +
    childQuantity * basePrice * 0.5 +
    wheelchairQuantity * basePrice;

  // Load movies when the form opens.
  useEffect(() => {
    let cancelled = false;

    async function loadMovies() {
      try {
        setMoviesLoading(true);
        setError("");

        const response = await getMovies();
        const data = getResponseData(response);

        if (!cancelled) {
          setMovies(data.items || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load movies.");
        }
      } finally {
        if (!cancelled) {
          setMoviesLoading(false);
        }
      }
    }

    loadMovies();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load showtimes when a movie is selected.
  useEffect(() => {
    let cancelled = false;

    async function loadShowtimes() {
      if (!selectedMovie) {
        setShowtimes([]);
        setSelectedShowtime("");
        return;
      }

      try {
        setShowtimesLoading(true);
        setShowtimes([]);
        setSelectedShowtime("");
        setSelectedSeats([]);
        setSelectedWheelchairSpaces([]);
        setSeats([]);
        setWheelchairSpaces([]);
        setChildQuantity(0);
        setError("");

        const response = await getMovieShowtimes(selectedMovie);
        const data = getResponseData(response);

        if (!cancelled) {
          setShowtimes(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load showtimes.");
        }
      } finally {
        if (!cancelled) {
          setShowtimesLoading(false);
        }
      }
    }

    loadShowtimes();

    return () => {
      cancelled = true;
    };
  }, [selectedMovie]);

  // Load available seats when a showtime is selected.
  useEffect(() => {
    let cancelled = false;

    async function loadSeats() {
      if (!selectedShowtime) {
        setSeats([]);
        setWheelchairSpaces([]);
        return;
      }

      try {
        setSeatsLoading(true);
        setError("");
        setSelectedSeats([]);
        setSelectedWheelchairSpaces([]);
        setChildQuantity(0);

        const response = await getShowtimeSeats(selectedShowtime);
        const data = getResponseData(response);

        const loadedSeats = (data.seats || []).map((seat) => ({
          id: seat.seatId,
          row: seat.rowNumber,
          number: seat.seatNumber,
          displayOrder: seat.displayOrder,
          status: seat.status,
        }));

        const loadedWheelchairSpaces = (
          data.wheelchairSpaces || []
        ).map((space) => ({
          id: space.wheelchairSpaceId,
          spaceNumber: space.spaceNumber,
          status: space.status,
        }));

        if (!cancelled) {
          setSeats(loadedSeats);
          setWheelchairSpaces(loadedWheelchairSpaces);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load seats.");
        }
      } finally {
        if (!cancelled) {
          setSeatsLoading(false);
        }
      }
    }

    loadSeats();

    return () => {
      cancelled = true;
    };
  }, [selectedShowtime]);

  function handleSeatClick(seatNumber) {
    setError("");

    if (selectedSeats.includes(seatNumber)) {
      setSelectedSeats((previous) =>
        previous.filter((number) => number !== seatNumber)
      );

      if (childQuantity > selectedSeats.length - 1) {
        setChildQuantity(Math.max(0, selectedSeats.length - 1));
      }

      return;
    }

    if (totalQuantity >= MAX_TICKETS) {
      setError("A maximum of six tickets can be selected.");
      return;
    }

    setSelectedSeats((previous) => [...previous, seatNumber]);
  }

  function handleWheelchairClick(spaceNumber) {
    setError("");

    if (selectedWheelchairSpaces.includes(spaceNumber)) {
      setSelectedWheelchairSpaces((previous) =>
        previous.filter((number) => number !== spaceNumber)
      );
      return;
    }

    if (totalQuantity >= MAX_TICKETS) {
      setError("A maximum of six tickets can be selected.");
      return;
    }

    setSelectedWheelchairSpaces((previous) => [
      ...previous,
      spaceNumber,
    ]);
  }

  function handleChildQuantityChange(value) {
    const quantity = Number(value);

    if (
      Number.isInteger(quantity) &&
      quantity >= 0 &&
      quantity <= selectedSeats.length
    ) {
      setChildQuantity(quantity);
    }
  }

  async function handleCreateBooking(event) {
    event.preventDefault();
    setError("");

    if (!customerEmail.trim()) {
      setError("Enter the customer's email address.");
      return;
    }

    if (!selectedMovie || !selectedShowtime) {
      setError("Select a movie and showtime.");
      return;
    }

    if (totalQuantity < 1 || totalQuantity > MAX_TICKETS) {
      setError("Select between one and six tickets.");
      return;
    }

    if (regularQuantity < 0) {
      setError("The Child ticket quantity cannot exceed selected seats.");
      return;
    }

    setSubmitting(true);

    let reservationId = null;
    let bookingCreated = false;

    try {
      // Convert selected seat numbers back to database seat IDs.
      const seatIds = seats
        .filter((seat) => selectedSeats.includes(seat.number))
        .map((seat) => seat.id);

      const wheelchairSpaceIds = wheelchairSpaces
        .filter((space) =>
          selectedWheelchairSpaces.includes(space.spaceNumber)
        )
        .map((space) => space.id);

      if (seatIds.length !== selectedSeats.length) {
        throw new Error("Some selected seats could not be found. Please select them again.");
      }

      if (
        wheelchairSpaceIds.length !== selectedWheelchairSpaces.length
      ) {
        throw new Error("Some selected wheelchair spaces could not be found. Please select them again.");
      }

      // Create a temporary counter reservation for the customer.
      const reservationResponse = await createStaffReservation({
        showtimeId: Number(selectedShowtime),
        customerEmail: customerEmail.trim(),
        seatIds,
        wheelchairSpaceIds,
      });

      const reservationData = getResponseData(reservationResponse);
      reservationId = reservationData.reservationId;

      if (!reservationId) {
        throw new Error("The reservation was created, but its ID was not returned.");
      }

      // Convert the reservation into an unpaid counter booking.
      await createBooking({
        reservationId,
        bookingType: "reserve",
        tickets: {
          regular: regularQuantity,
          child: childQuantity,
          wheelchair: wheelchairQuantity,
        },
        customerEmail: customerEmail.trim(),
      });

      bookingCreated = true;

      await onCreated();
    } catch (err) {
      // If booking creation failed, release the temporary reservation.
      if (reservationId && !bookingCreated) {
        try {
          await cancelReservation(reservationId);
        } catch (cleanupError) {
          console.error(
            "Could not cancel the temporary reservation:",
            cleanupError
          );
        }
      }

      setError(
        err.message || "Could not create the booking."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="staff-create-booking-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0, 0, 0, 0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        overflowY: "auto",
      }}
    >
      <section
        className="staff-create-booking-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-booking-title"
        style={{
          background: "#171717",
          color: "#fff",
          border: "1px solid #a88945",
          borderRadius: "12px",
          width: "100%",
          maxWidth: "850px",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: "24px",
          margin: "auto",
        }}
      >
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            marginBottom: "20px",
          }}
        >
          <div>
            <h2 id="create-booking-title">Create Booking</h2>
            <p>Make a counter booking for a customer.</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            style={{
              background: "transparent",
              color: "#fff",
              border: "none",
              cursor: "pointer",
            }}
          >
            <X size={22} />
          </button>
        </header>

        <form onSubmit={handleCreateBooking}>
          <div style={{ display: "grid", gap: "16px" }}>
            <label>
              Customer email
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(event) => setCustomerEmail(event.target.value)}
                placeholder="customer@example.com"
                disabled={submitting}
                style={fieldStyle}
              />
            </label>

            <label>
              Movie
              <select
                required
                value={selectedMovie}
                onChange={(event) => setSelectedMovie(event.target.value)}
                disabled={moviesLoading || submitting}
                style={fieldStyle}
              >
                <option value="">
                  {moviesLoading ? "Loading movies..." : "Select a movie"}
                </option>

                {movies.map((movie) => (
                  <option
                    key={movie.movie_id}
                    value={movie.movie_id}
                  >
                    {movie.title}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Showtime
              <select
                required
                value={selectedShowtime}
                onChange={(event) => setSelectedShowtime(event.target.value)}
                disabled={!selectedMovie || showtimesLoading || submitting}
                style={fieldStyle}
              >
                <option value="">
                  {showtimesLoading
                    ? "Loading showtimes..."
                    : "Select a showtime"}
                </option>

                {showtimes.map((showtime) => (
                  <option
                    key={showtime.showtime_id}
                    value={showtime.showtime_id}
                  >
                    {formatDate(showtime.start_time)} —{" "}
                    {showtime.theater_name}, {showtime.room_name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedShowtime && (
            <>
              <hr style={dividerStyle} />

              <h3>Select seats</h3>

              {seatsLoading ? (
                <p>Loading available seats...</p>
              ) : seats.length === 0 && wheelchairSpaces.length === 0 ? (
                <p>No seat information is available for this showtime.</p>
              ) : (
                <SeatMap
                  seats={seats}
                  wheelchairSpaces={wheelchairSpaces}
                  selectedSeats={selectedSeats}
                  onSeatClick={handleSeatClick}
                  selectedWheelchairSpaces={selectedWheelchairSpaces}
                  onWheelchairClick={handleWheelchairClick}
                />
              )}

              <p style={{ marginTop: "12px" }}>
                Selected regular seats: {selectedSeats.length}
                <br />
                Selected wheelchair spaces: {selectedWheelchairSpaces.length}
                <br />
                Total tickets: {totalQuantity} / {MAX_TICKETS}
              </p>

              <hr style={dividerStyle} />

             
              <h3>Ticket types</h3>

              <div className="staff-create-booking-ticket-types">
                <div className="staff-create-booking-ticket-row">
                  <div>
                    <strong>Adult tickets: {regularQuantity}</strong>
                    <p>{formatAmount(basePrice)} each</p>
                  </div>
                  <div className="staff-ticket-quantity">
                    <span>−</span>
                    <strong>{regularQuantity}</strong>
                    <span>+</span>
                  </div>
                </div>

                <div className="staff-create-booking-ticket-row">
                  <div>
                    <strong>Child tickets: {childQuantity}</strong>
                    <p>50% discount — {formatAmount(basePrice * 0.5)} each</p>
                  </div>

                  <div className="staff-ticket-quantity">
                    <button
                      type="button"
                      onClick={() =>
                        setChildQuantity((previous) => Math.max(0, previous - 1))
                      }
                      disabled={submitting || childQuantity === 0}
                    >
                      −
                    </button>

                    <strong>{childQuantity}</strong>

                    <button
                      type="button"
                      onClick={() =>
                        setChildQuantity((previous) =>
                          Math.min(selectedSeats.length, previous + 1)
                        )
                      }
                      disabled={
                        submitting || childQuantity >= selectedSeats.length
                      }
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="staff-create-booking-ticket-row">
                  <div>
                    <strong>Wheelchair tickets: {wheelchairQuantity}</strong>
                    <p>{formatAmount(basePrice)} each</p>
                  </div>
                  <div className="staff-ticket-quantity">
                    <span>−</span>
                    <strong>{wheelchairQuantity}</strong>
                    <span>+</span>
                  </div>
                </div>
              </div>


              <hr style={dividerStyle} />

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <strong>Total amount</strong>
                <strong>{formatAmount(totalPrice)}</strong>
              </div>
            </>
          )}

          {error && (
            <p
              role="alert"
              style={{ color: "#ff7777", marginTop: "16px" }}
            >
              {error}
            </p>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "12px",
              marginTop: "24px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="staff-bookings-refresh"
            >
              Close
            </button>

            <button
              type="submit"
              disabled={
                submitting ||
                moviesLoading ||
                showtimesLoading ||
                seatsLoading ||
                !selectedMovie ||
                !selectedShowtime ||
                totalQuantity < 1 ||
                totalQuantity > MAX_TICKETS ||
                regularQuantity < 0 ||
                regularQuantity + childQuantity !== selectedSeats.length ||
                wheelchairQuantity !== selectedWheelchairSpaces.length
              }
              className="staff-bookings-create-button"
            >
              {submitting ? "Creating..." : "Create Counter Booking"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

const fieldStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  marginTop: "7px",
  padding: "11px",
  borderRadius: "6px",
  border: "1px solid #777",
  background: "#252525",
  color: "#fff",
};

const dividerStyle = {
  border: 0,
  borderTop: "1px solid #555",
  margin: "22px 0",
};

const smallTextStyle = {
  margin: "5px 0 0",
  fontSize: "13px",
  opacity: 0.75,
};

export default StaffBookingsPage;

