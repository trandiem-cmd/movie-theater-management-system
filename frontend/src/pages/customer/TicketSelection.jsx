import { useMemo, useState, useEffect } from "react";
import { calculateTicketPricing } from "../../api";
import "./TicketSelection.css";

function TicketSelection({
  selectedSeats = [],
  selectedWheelchairSpaces = [],
  seats = [],
  wheelchairSpaces = [],
  showtime = null,
  reservation = null,
  onContinue,
}) {
  const [remainingSeconds, setRemainingSeconds] = useState(600);

  const [seatTicketTypes, setSeatTicketTypes] = useState(() =>
    Object.fromEntries(
      selectedSeats.map((seatNumber) => [
        String(seatNumber),
        "adult",
      ])
    )
  );

  const [prices, setPrices] = useState({
    adult: null,
    child: null,
    wheelchair: null,
  });

  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState("");
  const [isFirstPublicScreening, setIsFirstPublicScreening] = useState(false);

  // Support the common showtime ID property names.
  const showtimeId =
    showtime?.showtimeId ??
    showtime?.showtime_id ??
    showtime?.id;

  // Keep ticket types synchronized with selected seats.
  useEffect(() => {
    setSeatTicketTypes((previous) =>
      Object.fromEntries(
        selectedSeats.map((seatNumber) => {
          const key = String(seatNumber);

          return [
            key,
            previous[key] === "child" ? "child" : "adult",
          ];
        })
      )
    );
  }, [selectedSeats]);

  // Fetch authoritative prices from the backend.
  useEffect(() => {
    let isCurrent = true;

    const loadPrices = async () => {
      if (!showtimeId) {
        setPrices({
          adult: null,
          child: null,
          wheelchair: null,
        });
        setPricingError("Could not identify the selected showtime.");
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
            calculateTicketPricing(showtimeId, "adult"),
            calculateTicketPricing(showtimeId, "child"),
            calculateTicketPricing(showtimeId, "wheelchair"),
          ]);

        if (!isCurrent) return;

        // The controller returns its calculated result in `pricing`.
        const adultPricing =
          adultResult.pricing ?? adultResult;
        const childPricing =
          childResult.pricing ?? childResult;
        const wheelchairPricing =
          wheelchairResult.pricing ?? wheelchairResult;
        // Check whether this is the first public screening.
        setIsFirstPublicScreening(
          Boolean(adultPricing.isFirstPublicScreening)
        );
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

        setPrices(nextPrices);
      } catch (error) {
        if (!isCurrent) return;

        setPricingError(
          error.message || "Unable to load ticket prices."
        );
      } finally {
        if (isCurrent) {
          setPricingLoading(false);
        }
      }
    };

    loadPrices();

    return () => {
      isCurrent = false;
    };
  }, [showtimeId]);

  // Reservation countdown.
  useEffect(() => {
    if (!reservation?.expiresAt) return;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil(
          (new Date(reservation.expiresAt).getTime() -
            Date.now()) /
            1000
        )
      );

      setRemainingSeconds(remaining);
    };

    updateCountdown();

    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [reservation?.expiresAt]);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  const regularPrice = prices.adult;
  const childPrice = prices.child;
  const wheelchairPrice = prices.wheelchair;

  // Resolve database IDs for selected seats.
  const selectedSeatDetails = selectedSeats.map((seatNumber) => {
    const seat = seats.find(
      (item) => String(item.number) === String(seatNumber)
    );

    return {
      seatNumber,
      seatId: seat?.id,
      ticketType:
        seatTicketTypes[String(seatNumber)] || "adult",
    };
  });

  // Resolve database IDs for wheelchair spaces.
  const selectedWheelchairDetails = selectedWheelchairSpaces.map(
    (spaceNumber) => {
      const space = wheelchairSpaces.find(
        (item) =>
          String(item.spaceNumber) === String(spaceNumber)
      );

      return {
        spaceNumber,
        wheelchairSpaceId: space?.id,
        ticketType: "wheelchair",
      };
    }
  );

  const regularQuantity = selectedSeatDetails.filter(
    (item) => item.ticketType === "adult"
  ).length;

  const childQuantity = selectedSeatDetails.filter(
    (item) => item.ticketType === "child"
  ).length;

  const wheelchairQuantity = selectedWheelchairDetails.length;

  const totalTickets =
    regularQuantity + childQuantity + wheelchairQuantity;

  // Calculate the total in cents to avoid floating-point rounding issues.
  const totalPriceCents = useMemo(() => {
    if (
      regularPrice === null ||
      childPrice === null ||
      wheelchairPrice === null
    ) {
      return null;
    }

    return (
      regularQuantity * Math.round(regularPrice * 100) +
      childQuantity * Math.round(childPrice * 100) +
      wheelchairQuantity * Math.round(wheelchairPrice * 100)
    );
  }, [
    regularQuantity,
    childQuantity,
    wheelchairQuantity,
    regularPrice,
    childPrice,
    wheelchairPrice,
  ]);

  const totalPrice =
    totalPriceCents === null ? null : totalPriceCents / 100;

  const allSeatIdsValid = selectedSeatDetails.every(
    (item) =>
      Number.isSafeInteger(Number(item.seatId)) &&
      Number(item.seatId) > 0
  );

  const allWheelchairIdsValid = selectedWheelchairDetails.every(
    (item) =>
      Number.isSafeInteger(Number(item.wheelchairSpaceId)) &&
      Number(item.wheelchairSpaceId) > 0
  );

  const pricingReady =
    !pricingLoading &&
    !pricingError &&
    totalPriceCents !== null;

  const canContinue =
    totalTickets > 0 &&
    allSeatIdsValid &&
    allWheelchairIdsValid &&
    remainingSeconds > 0 &&
    pricingReady;

  const handleTicketTypeChange = (seatNumber, ticketType) => {
    setSeatTicketTypes((previous) => ({
      ...previous,
      [String(seatNumber)]: ticketType,
    }));
  };

  const handleContinue = () => {
    if (!canContinue) return;

    const ticketAssignments = [
      ...selectedSeatDetails.map((item) => ({
        seatId: Number(item.seatId),
        ticketType: item.ticketType,
      })),

      ...selectedWheelchairDetails.map((item) => ({
        wheelchairSpaceId: Number(item.wheelchairSpaceId),
        ticketType: "wheelchair",
      })),
    ];

    onContinue?.({
      ticketAssignments,

      tickets: {
        regular: regularQuantity,
        child: childQuantity,
        wheelchair: wheelchairQuantity,
      },

      prices: {
        regular: regularPrice,
        child: childPrice,
        wheelchair: wheelchairPrice,
        total: totalPrice,
      },

      selectedSeats,
      selectedWheelchairSpaces,
    });
  };

  const formatPrice = (price) =>
    price === null || price === undefined
      ? "—"
      : `${Number(price).toFixed(2)} €`;

  return (
    <section className="ticket-selection">
      <div className="ticket-selection-main">
            {isFirstPublicScreening && (
          <div className="first-screening-notice">
            <strong>🎬 First screening at this cinema!</strong>
            <p>
              This is the first public screening of this movie at this cinema.
              A 15% first-screening surcharge is included in your ticket price.
            </p>
          </div>
        )}
        <h2>Select your tickets</h2>

        <div className="reservation-countdown">
          Reservation time remaining:{" "}
          <strong>
            {String(minutes).padStart(2, "0")}:
            {String(seconds).padStart(2, "0")}
          </strong>
        </div>

        {pricingLoading && (
          <p className="ticket-selection-hint">
            Calculating ticket prices...
          </p>
        )}

        {pricingError && (
          <p className="ticket-selection-hint">
            {pricingError} Please try again.
          </p>
        )}

        <div className="ticket-type-list">
          <h3>Regular seats</h3>

          {selectedSeatDetails.length === 0 ? (
            <p>No regular seats selected.</p>
          ) : (
            selectedSeatDetails.map((item) => (
              <div
                className="ticket-row"
                key={String(item.seatNumber)}
              >
                <div className="ticket-row-information">
                  <h3>Seat {item.seatNumber}</h3>

                  <span>
                    {formatPrice(
                      item.ticketType === "child"
                        ? childPrice
                        : regularPrice
                    )}
                  </span>
                </div>

                <div className="ticket-seat-type">
                  <select
                    value={item.ticketType}
                    onChange={(event) =>
                      handleTicketTypeChange(
                        item.seatNumber,
                        event.target.value
                      )
                    }
                    aria-label={`Ticket type for seat ${item.seatNumber}`}
                  >
                    <option value="adult">Adult</option>
                    <option value="child">Child</option>
                  </select>
                </div>
              </div>
            ))
          )}

          {selectedWheelchairDetails.length > 0 && (
            <>
              <h3 className="wheelchair-section-title">
                Wheelchair spaces
              </h3>

              {selectedWheelchairDetails.map((item) => (
                <div
                  className="ticket-row"
                  key={String(item.spaceNumber)}
                >
                  <div className="ticket-row-information">
                    <h3>
                      Wheelchair space {item.spaceNumber}
                    </h3>

                    <span>{formatPrice(wheelchairPrice)}</span>
                  </div>

                  <div className="wheelchair-ticket-label">
                    Wheelchair
                  </div>
                </div>
              ))}
            </>
          )}
        </div>

        {remainingSeconds === 0 && (
          <p className="ticket-selection-hint">
            Your reservation has expired. Please select your seats
            again.
          </p>
        )}

        {(!allSeatIdsValid || !allWheelchairIdsValid) && (
          <p className="ticket-selection-hint">
            Could not identify all selected seats. Please refresh
            the seat map.
          </p>
        )}

        {pricingReady && (
          <p className="ticket-selection-hint">
            Child tickets receive a 50% discount. Children aged 12
            or younger must have their age verified at the entrance.
          </p>
        )}
      </div>

      <aside className="ticket-summary">
        <h3>Your tickets</h3>

        <p>{totalTickets} tickets selected</p>

        <div className="ticket-summary-line">
          <span>Adult × {regularQuantity}</span>
          <span>
            {formatPrice(
              regularPrice === null
                ? null
                : regularQuantity * regularPrice
            )}
          </span>
        </div>

        <div className="ticket-summary-line">
          <span>Child × {childQuantity}</span>
          <span>
            {formatPrice(
              childPrice === null
                ? null
                : childQuantity * childPrice
            )}
          </span>
        </div>

        <div className="ticket-summary-line">
          <span>Wheelchair × {wheelchairQuantity}</span>
          <span>
            {formatPrice(
              wheelchairPrice === null
                ? null
                : wheelchairQuantity * wheelchairPrice
            )}
          </span>
        </div>

        <div className="ticket-summary-total">
          <strong>Total</strong>
          <strong>{formatPrice(totalPrice)}</strong>
        </div>

        <div className="ticket-summary-seats">
          <strong>Selected seats</strong>

          <p>
            {selectedSeats.length
              ? selectedSeats.join(", ")
              : "No regular seats"}
          </p>

          <p>
            {selectedWheelchairSpaces.length
              ? `Wheelchair spaces: ${selectedWheelchairSpaces.join(", ")}`
              : "No wheelchair spaces"}
          </p>
        </div>

        <button
          type="button"
          className="ticket-continue-button"
          disabled={!canContinue}
          onClick={handleContinue}
        >
          Continue to review
        </button>
      </aside>
    </section>
  );
}

export default TicketSelection;