
import { useEffect, useState } from "react";
import { X } from "lucide-react";

import {
  getMovies,
  getMovieShowtimes,
  getShowtimeSeats,
  createStaffReservation,
  createBooking,
  cancelReservation,
  calculateTicketPricing,
} from "../../api";

import SeatMap from "../../components/seat/SeatMap";
import "./StaffCreateBookingForm.css";

const MAX_TICKETS = 6;

function getResponseData(response) {
  return response?.data ?? response;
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

  const [seatTicketTypes, setSeatTicketTypes] = useState({});

const [prices, setPrices] = useState({
  adult: null,
  child: null,
  wheelchair: null,
});

const [pricingLoading, setPricingLoading] = useState(false);
const [pricingError, setPricingError] = useState("");
const [isFirstPublicScreening, setIsFirstPublicScreening] = useState(false);

  const [moviesLoading, setMoviesLoading] = useState(true);
  const [showtimesLoading, setShowtimesLoading] = useState(false);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");

  const regularQuantity = selectedSeats.filter(
  (seatNumber) => seatTicketTypes[String(seatNumber)] !== "child"
).length;

const childQuantity = selectedSeats.filter(
  (seatNumber) => seatTicketTypes[String(seatNumber)] === "child"
).length;

const wheelchairQuantity = selectedWheelchairSpaces.length;

const totalQuantity = selectedSeats.length + wheelchairQuantity;

const pricingReady = Object.values(prices).every(
  (price) => price !== null && Number.isFinite(price)
);

const totalPrice = pricingReady
  ? Math.round(
      (
        regularQuantity * prices.adult +
        childQuantity * prices.child +
        wheelchairQuantity * prices.wheelchair
      ) * 100
    ) / 100
  : null;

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
       setSeatTicketTypes({});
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


  // Load ticket prices when a showtime is selected.
useEffect(() => {
  let isCurrent = true;

  async function loadPrices() {
    if (!selectedShowtime) {
      setPrices({
        adult: null,
        child: null,
        wheelchair: null,
      });
      setPricingError("");
      setIsFirstPublicScreening(false);
      return;
    }

    setPricingLoading(true);
    setPricingError("");
    setPrices({
      adult: null,
      child: null,
      wheelchair: null,
    });

    try {
      const [adultResult, childResult, wheelchairResult] =
        await Promise.all([
          calculateTicketPricing(selectedShowtime, "adult"),
          calculateTicketPricing(selectedShowtime, "child"),
          calculateTicketPricing(selectedShowtime, "wheelchair"),
        ]);

      if (!isCurrent) return;

      const adultPricing = adultResult.pricing ?? adultResult;
      const childPricing = childResult.pricing ?? childResult;
      const wheelchairPricing =
        wheelchairResult.pricing ?? wheelchairResult;

      const nextPrices = {
        adult: Number(adultPricing.finalPrice),
        child: Number(childPricing.finalPrice),
        wheelchair: Number(wheelchairPricing.finalPrice),
      };

      if (
        !Object.values(nextPrices).every(
          (price) => Number.isFinite(price) && price >= 0
        )
      ) {
        throw new Error("The backend returned invalid ticket prices.");
      }

      setIsFirstPublicScreening(
        Boolean(adultPricing.isFirstPublicScreening)
      );

      setPrices(nextPrices);
    } catch (err) {
      if (!isCurrent) return;

      setPricingError(
        err.message || "Unable to load ticket prices."
      );
    } finally {
      if (isCurrent) {
        setPricingLoading(false);
      }
    }
  }

  loadPrices();

  return () => {
    isCurrent = false;
  };
}, [selectedShowtime]);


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
        setSeatTicketTypes({});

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

    setSeatTicketTypes((previous) => {
      const updated = { ...previous };
      delete updated[String(seatNumber)];
      return updated;
    });

    return;
  }

  if (totalQuantity >= MAX_TICKETS) {
    setError("A maximum of six tickets can be selected.");
    return;
  }

  setSelectedSeats((previous) => [...previous, seatNumber]);

  setSeatTicketTypes((previous) => ({
    ...previous,
    [String(seatNumber)]: "adult",
  }));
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
        throw new Error(
          "Some selected seats could not be found. Please select them again."
        );
      }

      if (
        wheelchairSpaceIds.length !== selectedWheelchairSpaces.length
      ) {
        throw new Error(
          "Some selected wheelchair spaces could not be found. Please select them again."
        );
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
        throw new Error(
          "The reservation was created, but its ID was not returned."
        );
      }
// Create ticket assignments using each seat's selected ticket type.
const ticketAssignments = [
  ...seats
    .filter((seat) => selectedSeats.includes(seat.number))
    .map((seat) => ({
      seatId: Number(seat.id),
      ticketType: seatTicketTypes[String(seat.number)] || "adult",
    })),

  ...wheelchairSpaces
    .filter((space) =>
      selectedWheelchairSpaces.includes(space.spaceNumber)
    )
    .map((space) => ({
      wheelchairSpaceId: Number(space.id),
      ticketType: "wheelchair",
    })),
];

// Convert the reservation into an unpaid counter booking.
await createBooking({
  reservationId,
  bookingType: "reserve",
  tickets: {
    regular: regularQuantity,
    child: childQuantity,
    wheelchair: wheelchairQuantity,
  },
  ticketAssignments,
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

      setError(err.message || "Could not create the booking.");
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
{pricingLoading && <p>Loading ticket prices...</p>}

{pricingError && (
  <p role="alert" className="staff-create-booking-error">
    {pricingError}
  </p>
)}

{pricingReady && (
  <>
    {isFirstPublicScreening && (
      <div className="staff-first-screening-notice">
        <strong>First public screening</strong>
        <p>Special first-screening pricing applies.</p>
      </div>
    )}

    <div className="staff-create-booking-ticket-types">
      <h3>Regular seats</h3>

      {selectedSeats.length === 0 ? (
        <p>No regular seats selected.</p>
      ) : (
        selectedSeats.map((seatNumber) => {
          const ticketType =
            seatTicketTypes[String(seatNumber)] || "adult";

          return (
            <div className="staff-ticket-row" key={String(seatNumber)}>
              <div>
                <h4>Seat {seatNumber}</h4>
                <span>
                  {formatAmount(
                    ticketType === "child" ? prices.child : prices.adult
                  )}
                </span>
              </div>

              <div className="staff-ticket-seat-type">
                <select
                  value={ticketType}
                  onChange={(event) =>
                    setSeatTicketTypes((previous) => ({
                      ...previous,
                      [String(seatNumber)]: event.target.value,
                    }))
                  }
                  disabled={submitting}
                  aria-label={`Ticket type for seat ${seatNumber}`}
                >
                  <option value="adult">Adult</option>
                  <option value="child">Child</option>
                </select>
              </div>
            </div>
          );
        })
      )}

      <h3>Wheelchair spaces</h3>

      {selectedWheelchairSpaces.map((spaceNumber) => (
        <div className="staff-ticket-row" key={String(spaceNumber)}>
          <div>
            <h4>Wheelchair space {spaceNumber}</h4>
            <span>{formatAmount(prices.wheelchair)}</span>
          </div>

          <strong>Wheelchair</strong>
        </div>
      ))}
    </div>

    <hr style={dividerStyle} />

    <aside className="staff-ticket-summary">
      <h3>Booking summary</h3>

      <p>{totalQuantity} tickets selected</p>

      <div className="staff-ticket-summary-line">
        <span>Adult × {regularQuantity}</span>
        <span>{formatAmount(regularQuantity * prices.adult)}</span>
      </div>

      <div className="staff-ticket-summary-line">
        <span>Child × {childQuantity}</span>
        <span>{formatAmount(childQuantity * prices.child)}</span>
      </div>

      <div className="staff-ticket-summary-line">
        <span>Wheelchair × {wheelchairQuantity}</span>
        <span>
          {formatAmount(wheelchairQuantity * prices.wheelchair)}
        </span>
      </div>

      <div className="staff-ticket-summary-total">
        <strong>Total amount</strong>
        <strong>{formatAmount(totalPrice)}</strong>
      </div>
    </aside>
  </>
)}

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
  pricingLoading ||
  !pricingReady ||
  Boolean(pricingError) ||
  !selectedMovie ||
  !selectedShowtime ||
  totalQuantity < 1 ||
  totalQuantity > MAX_TICKETS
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

export default StaffCreateBookingForm;
