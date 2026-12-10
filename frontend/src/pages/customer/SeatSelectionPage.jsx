import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  getShowtimeSeats,
  getReservation,
  cancelReservation,
} from "../../api";

import SeatMap from "../../components/seat/SeatMap";
import SeatLegend from "../../components/seat/SeatLegend";
import MovieInfoCard from "../../components/movie/MovieInfoCard";
import BookingProgress from "../../components/booking/BookingProgress";
import ReservationSummary from "../../components/booking/ReservationSummary";

import "./SeatSelectionPage.css";
import BookingFlow from "../../components/booking/BookingFlow";

function SeatSelectionPage() {
  const { id: showtimeId } = useParams();
  const location = useLocation();

  const movieId = location.state?.movieId;
  const showtime = location.state?.showtime ?? null;

  const [movie, setMovie] = useState(null);
  const [movieLoading, setMovieLoading] = useState(true);
  const [movieError, setMovieError] = useState("");

  const [seats, setSeats] = useState([]);
  const [wheelchairSpaces, setWheelchairSpaces] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(true);
  const [seatsError, setSeatsError] = useState("");

  const [selectedSeats, setSelectedSeats] = useState([]);
  const [selectedWheelchairSpaces, setSelectedWheelchairSpaces] = useState([]);
  const [seatLimitError, setSeatLimitError] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [hasStartedBooking, setHasStartedBooking] = useState(false);
  const [syncKey, setSyncKey] = useState(0);
  const [restoredReservation, setRestoredReservation] = useState(null);
  const [activeReservation, setActiveReservation] = useState(null);
  const [cancellingReservation, setCancellingReservation] = useState(false);
  const [reservationError, setReservationError] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [seatRefreshKey, setSeatRefreshKey] = useState(0);
  const [showIsolatedSeatWarning, setShowIsolatedSeatWarning] =
  useState(false);

  // Remember whether the customer is on the seat selection page.
  useEffect(() => {
    if (!seatsLoading) {
      sessionStorage.setItem(
        `booking-step-${showtimeId}`,
        currentStep === 1 ? "seats" : "tickets"
      );
    }
  }, [currentStep, showtimeId, seatsLoading]);

const formattedShowtime = showtime
  ? {
      showtimeId: showtime.showtime_id,
      cinema: showtime.theater_name,
        auditorium: showtime.room_name,
        location: showtime.city,
        date: new Date(showtime.start_time).toLocaleDateString("en-GB", {
          timeZone: "Europe/Helsinki",
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
        doorsOpen: showtime.door_open_time,
        advertisementsStart: showtime.advertisement_start_time,
        time: showtime.start_time,
        movieEnds: showtime.end_time,
        ticketPrice: showtime.base_price,
      }
    : null;

  // Load movie details
  useEffect(() => {
    let cancelled = false;

    async function loadMovie() {
      setMovieLoading(true);
      setMovieError("");

      if (!movieId) {
        setMovieError("Movie ID is missing.");
        setMovieLoading(false);
        return;
      }

      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/movies/${movieId}`
        );

        if (!response.ok) {
          throw new Error("Failed to load movie details.");
        }

        const result = await response.json();

        if (!cancelled) {
          setMovie(result.data ?? result);
        }
      } catch (error) {
        if (!cancelled) {
          setMovieError(error.message);
        }
      } finally {
        if (!cancelled) {
          setMovieLoading(false);
        }
      }
    }

    loadMovie();

    return () => {
      cancelled = true;
    };
  }, [movieId]);

  // Load real seat availability
  useEffect(() => {
    let cancelled = false;

    async function loadSeats() {
      setSeatsLoading(true);
      setSeatsError("");
      setSelectedSeats([]);
      setSelectedWheelchairSpaces([]);
      setCurrentStep(1);

      try {
        const result = await getShowtimeSeats(showtimeId);
        const data = result.data ?? result;
        const loadedSeats = data.seats.map((seat) => ({
          id: seat.seatId,
          row: seat.rowNumber,
          number: seat.seatNumber,
          displayOrder: seat.displayOrder,
          status: seat.status,
        }));

        const loadedWheelchairSpaces = data.wheelchairSpaces.map(
          (space) => ({
            id: space.wheelchairSpaceId,
            spaceNumber: space.spaceNumber,
            status: space.status,
          })
        );

        if (cancelled) return;

        setSeats(loadedSeats);
        setWheelchairSpaces(loadedWheelchairSpaces);

        // Check for an existing reservation after a page refresh.
        const storageKey = `reservation-${showtimeId}`;
        const savedReservationId = sessionStorage.getItem(storageKey);

        if (savedReservationId) {
          try {
            const result = await getReservation(savedReservationId);
            const reservation = result.data ?? result;

            if (cancelled) return;

            // Restore only active reservations for this showtime.
            if (
              reservation.status === "active" &&
              Number(reservation.showtimeId) === Number(showtimeId) &&
              new Date(reservation.expiresAt) > new Date()
            ) {
              const reservedSeats = loadedSeats.filter((seat) =>
                reservation.seatIds.some(
                  (id) => Number(id) === Number(seat.id)
                )
              );

              const reservedWheelchairSpaces =
                loadedWheelchairSpaces.filter((space) =>
                  reservation.wheelchairSpaceIds.some(
                    (id) => Number(id) === Number(space.id)
                  )
                );

              if (
                reservedSeats.length !== reservation.seatIds.length ||
                reservedWheelchairSpaces.length !==
                  reservation.wheelchairSpaceIds.length
              ) {
                throw new Error("Could not restore all reserved seats.");
              }

              setSelectedSeats(
                reservedSeats.map((seat) => seat.number)
              );

              setSelectedWheelchairSpaces(
                reservedWheelchairSpaces.map(
                  (space) => space.spaceNumber
                )
              );
              // Allow customers to edit their own held seats.
              setSeats(
                loadedSeats.map((seat) =>
                  seat.status === "held" &&
                  reservedSeats.some(
                    (reserved) => reserved.id === seat.id
                  )
                    ? { ...seat, status: "available" }
                    : seat
                )
              );

              setWheelchairSpaces(
                loadedWheelchairSpaces.map((space) =>
                  space.status === "held" &&
                  reservedWheelchairSpaces.some(
                    (reserved) => reserved.id === space.id
                  )
                    ? { ...space, status: "available" }
                    : space
                )
              );
              const savedStep = sessionStorage.getItem(
                `booking-step-${showtimeId}`
              );

              setRestoredReservation(reservation);
              setHasStartedBooking(true);
              setCurrentStep(savedStep === "seats" ? 1 : 3);
            } else {
              // Remove expired or inactive reservations.
              sessionStorage.removeItem(storageKey);
            }
          } catch (error) {
            if (cancelled) return;

            if ([401, 403, 404, 410].includes(error.status)) {
              // Remove reservations that are no longer accessible.
              sessionStorage.removeItem(storageKey);
            } else {
              // Keep the saved reservation if recovery temporarily fails.
              setSeatsError(
                error.message || "Could not restore your reservation."
              );
            }
          }
        }
      } catch (error) {
        if (!cancelled) {
          setSeatsError(error.message || "Failed to load seats.");
        }
      } finally {
        if (!cancelled) {
          setSeatsLoading(false);
        }
      }
    }

    if (showtimeId) {
      loadSeats();
    } else {
      setSeatsError("Showtime ID is missing.");
      setSeatsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [showtimeId, seatRefreshKey]);

  const totalSelected =
    selectedSeats.length + selectedWheelchairSpaces.length;

 function handleSeatClick(seatNumber) {
  setSeatLimitError("");

  // Hide the previous warning when the customer changes their selection.
  setShowIsolatedSeatWarning(false);

    if (selectedSeats.includes(seatNumber)) {
      setSelectedSeats((previous) =>
        previous.filter((number) => number !== seatNumber)
      );
      return;
    }

    if (totalSelected >= 6) {
      setSeatLimitError("You can select a maximum of 6 seats per booking.");
      return;
    }

    setSelectedSeats((previous) => [...previous, seatNumber]);
  }

 function handleWheelchairClick(spaceNumber) {
  setSeatLimitError("");

  // Hide the previous warning when the customer changes their selection.
  setShowIsolatedSeatWarning(false);

    if (selectedWheelchairSpaces.includes(spaceNumber)) {
      setSelectedWheelchairSpaces((previous) =>
        previous.filter((number) => number !== spaceNumber)
      );
      return;
    }

    if (totalSelected >= 6) {
      setSeatLimitError("You can select a maximum of 6 seats per booking.");
      return;
    }

    setSelectedWheelchairSpaces((previous) => [
      ...previous,
      spaceNumber,
    ]);
  }

  // Cancel the active reservation and refresh seat availability.
async function handleCancelReservation() {
  if (
    !activeReservation?.reservationId ||
    cancellingReservation ||
    bookingBusy
  ) {
    return;
  }

  setCancellingReservation(true);
  setReservationError("");

  try {
    await cancelReservation(activeReservation.reservationId);

    sessionStorage.removeItem(`reservation-${showtimeId}`);
    sessionStorage.removeItem(`booking-step-${showtimeId}`);

    setActiveReservation(null);
    setRestoredReservation(null);
    setHasStartedBooking(false);
    setSelectedSeats([]);
    setSelectedWheelchairSpaces([]);
    setSeatLimitError("");
    setCurrentStep(1);
    setSyncKey(0);

    setSeatRefreshKey((previous) => previous + 1);
  } catch (error) {
    setReservationError(
      error.message || "Failed to cancel your reservation."
    );
  } finally {
    setCancellingReservation(false);
  }
}

// Check if the selected seats leave one empty seat between them.

function hasIsolatedSeat() {
  const occupiedSeats = seats.filter(
    (seat) =>
      ["booked", "held", "inactive", "unavailable"].includes(
        seat.status
      ) || selectedSeats.includes(seat.number)
  );

  const selectedSeatIds = new Set(
    seats
      .filter((seat) => selectedSeats.includes(seat.number))
      .map((seat) => seat.id)
  );

  const rows = [...new Set(seats.map((seat) => seat.row))];

  return rows.some((rowNumber) => {
    const rowSeats = seats
      .filter((seat) => seat.row === rowNumber)
      .sort((a, b) => {
        const first = a.displayOrder ?? a.number;
        const second = b.displayOrder ?? b.number;
        return first - second;
      });

    return rowSeats.some((seat, index) => {
      if (
        seat.status !== "available" ||
        selectedSeats.includes(seat.number)
      ) {
        return false;
      }

      const previousSeat = rowSeats[index - 1];
      const nextSeat = rowSeats[index + 1];

      const previousOccupied =
        previousSeat &&
        occupiedSeats.some(
          (item) => item.id === previousSeat.id
        );

      const nextOccupied =
        nextSeat &&
        occupiedSeats.some(
          (item) => item.id === nextSeat.id
        );

     // Warn only when an empty seat is trapped between two occupied seats
// and at least one neighbouring seat was selected by this customer.
return (
  previousOccupied &&
  nextOccupied &&
  (
    selectedSeatIds.has(previousSeat.id) ||
    selectedSeatIds.has(nextSeat.id)
  )
);
    });
  });
}

function handleContinueToBooking() {
  if (hasIsolatedSeat()) {
    setShowIsolatedSeatWarning(true);
    return;
  }

  proceedToBooking();
}

function proceedToBooking() {
  setShowIsolatedSeatWarning(false);

  if (hasStartedBooking) {
    setSyncKey((previous) => previous + 1);
  }

  setHasStartedBooking(true);
  setCurrentStep(2);
}

  return (
    <div className="seat-selection-page">
      {currentStep === 1 ? (
        <Link
          to={movieId ? `/movies/${movieId}` : "/movies"}
          className="booking-back-link"
        >
          <ArrowLeft size={20} strokeWidth={2} />
          Back to Showtimes
        </Link>
      ) : (
        <button
          type="button"
          className="booking-back-link"
          onClick={() => {
            if (currentStep === 5) {
              window.location.assign("/");
            } else {
              setCurrentStep(1);
            }
          }}
        >
          <ArrowLeft size={20} strokeWidth={2} />
          {currentStep === 5 ? "Back to Home Page" : "Back to Seats"}
        </button>
      )}

      {movieLoading ? (
        <p>Loading movie details...</p>
      ) : movieError ? (
        <p>{movieError}</p>
      ) : (
        <MovieInfoCard movie={movie} showtime={formattedShowtime} />
      )}

      <BookingProgress
        currentStep={currentStep}
        onStepClick={(step) => {
          if (currentStep < 5 && step === 1) {
            setCurrentStep(1);
          }
        }}
      />

      {currentStep === 1 && (
        <>
          <h1>Select Your Seats</h1>
          <p>Choose your preferred seats for this showtime.</p>

          <div className="seat-selection-layout">
            <section className="seat-map-section">
              <div className="seat-map-with-legend">
                {seatsLoading ? (
                <p>Loading seats...</p>
              ) : seatsError ? (
                <p role="alert">{seatsError}</p>
              ) : seats.length === 0 && wheelchairSpaces.length === 0 ? (
                <p role="status">
                  No seats are available for this auditorium yet.
                </p>
              ) : (
                <>
                  <SeatMap
                    seats={seats}
                    wheelchairSpaces={wheelchairSpaces}
                    selectedSeats={selectedSeats}
                    onSeatClick={handleSeatClick}
                    selectedWheelchairSpaces={selectedWheelchairSpaces}
                    onWheelchairClick={handleWheelchairClick}
                  />
                </>
              )}

              <SeatLegend isCustomer />
              </div>
            </section>
            
            <ReservationSummary
              selectedSeats={selectedSeats}
              selectedWheelchairSpaces={selectedWheelchairSpaces}
              seats={seats}
              seatLimitError={seatLimitError}
              seatsLoading={seatsLoading}
              seatsError={seatsError}
              reservation={activeReservation}
              reservationError={reservationError}
              onCancelReservation={handleCancelReservation}
              cancellingReservation={cancellingReservation}
              bookingBusy={bookingBusy}
              onClearSelection={() => {
                setSelectedSeats([]);
                setSelectedWheelchairSpaces([]);
                setSeatLimitError("");
              }}
              showIsolatedSeatWarning={showIsolatedSeatWarning}
onKeepSelection={proceedToBooking}
onChangeSeats={() => setShowIsolatedSeatWarning(false)}
              onContinue={handleContinueToBooking}
            />
          </div>
        </>
      )}
      {hasStartedBooking && (
  <div
    style={{
      display: currentStep === 1 ? "none" : "block",
    }}
  >
    <BookingFlow
      selectedSeats={selectedSeats}
      selectedWheelchairSpaces={selectedWheelchairSpaces}
      seats={seats}
      wheelchairSpaces={wheelchairSpaces}
      showtime={formattedShowtime}
      showtimeId={showtimeId}
      onStepChange={setCurrentStep}
      syncKey={syncKey}
      restoredReservation={restoredReservation}
      onReservationChange={setActiveReservation}
      onBusyChange={setBookingBusy}
    />
  </div>
)}
    </div>
  );
}

export default SeatSelectionPage;
