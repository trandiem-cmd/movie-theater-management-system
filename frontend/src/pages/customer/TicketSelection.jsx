import { useMemo, useState, useEffect } from "react";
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

  // Store ticket type separately for each selected seat.
  const [seatTicketTypes, setSeatTicketTypes] = useState(() =>
    Object.fromEntries(
      selectedSeats.map((seatNumber) => [
        String(seatNumber),
        "adult",
      ])
    )
  );

  // Keep the selected ticket types synchronized with selected seats.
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

  const basePrice = Number(
    String(showtime?.ticketPrice ?? "0").replace(/[^\d.]/g, "")
  );

  const regularPrice = basePrice;
  const childPrice = basePrice * 0.5;
  const wheelchairPrice = basePrice;

  // Resolve the actual database IDs for selected seats.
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

  // Resolve the actual database IDs for wheelchair spaces.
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

  // Calculate quantities from individual ticket assignments.
  const regularQuantity = selectedSeatDetails.filter(
    (item) => item.ticketType === "adult"
  ).length;

  const childQuantity = selectedSeatDetails.filter(
    (item) => item.ticketType === "child"
  ).length;

  const wheelchairQuantity = selectedWheelchairDetails.length;

  const totalPrice = useMemo(
    () =>
      regularQuantity * regularPrice +
      childQuantity * childPrice +
      wheelchairQuantity * wheelchairPrice,
    [
      regularQuantity,
      childQuantity,
      wheelchairQuantity,
      regularPrice,
      childPrice,
      wheelchairPrice,
    ]
  );

  const totalTickets =
    regularQuantity + childQuantity + wheelchairQuantity;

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

  const canContinue =
    totalTickets > 0 &&
    allSeatIdsValid &&
    allWheelchairIdsValid &&
    remainingSeconds > 0;

  const handleTicketTypeChange = (seatNumber, ticketType) => {
    setSeatTicketTypes((previous) => ({
      ...previous,
      [String(seatNumber)]: ticketType,
    }));
  };

  const handleContinue = () => {
    if (!canContinue) return;

    // Each selected seat has its own ticket type.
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

      // Keep this structure for compatibility with ReviewStep
      // and the backend quantity validation.
      tickets: {
        regular: regularQuantity,
        child: childQuantity,
        wheelchair: wheelchairQuantity,
      },

      prices: {
        regular: regularPrice,
        child: childPrice,
        wheelchair: wheelchairPrice,
        total: Number(totalPrice.toFixed(2)),
      },

      selectedSeats,
      selectedWheelchairSpaces,
    });
  };

  const formatPrice = (price) => `${price.toFixed(2)} €`;

  return (
    <section className="ticket-selection">
      <div className="ticket-selection-main">
        <h2>Select your tickets type</h2>

        <div className="reservation-countdown">
          Reservation time remaining:{" "}
          <strong>
            {String(minutes).padStart(2, "0")}:
            {String(seconds).padStart(2, "0")}
          </strong>
        </div>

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

        {!allSeatIdsValid || !allWheelchairIdsValid ? (
          <p className="ticket-selection-hint">
            Could not identify all selected seats. Please refresh
            the seat map.
          </p>
        ) : null}
      </div>

      <aside className="ticket-summary">
        <h3>Your tickets</h3>

        <p>{totalTickets} tickets selected</p>

        <div className="ticket-summary-line">
          <span>Adult × {regularQuantity}</span>
          <span>
            {formatPrice(regularQuantity * regularPrice)}
          </span>
        </div>

        <div className="ticket-summary-line">
          <span>Child × {childQuantity}</span>
          <span>
            {formatPrice(childQuantity * childPrice)}
          </span>
        </div>

        <div className="ticket-summary-line">
          <span>Wheelchair × {wheelchairQuantity}</span>
          <span>
            {formatPrice(wheelchairQuantity * wheelchairPrice)}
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