
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  getMyPendingBookings,
  getMyTickets,
  getTicketHistory,
  getLoyaltyProgress,
  cancelCustomerBooking,
  resumeOnlinePayment,
} from "../../api";

import "./MyTicketsPage.css";

// Format ticket type for display.
const formatTicketType = (type) => {
  const labels = {
    adult: "Adult",
    child: "Child",
    wheelchair: "Wheelchair",
  };

  return labels[type?.toLowerCase()] || "N/A";
};

function MyTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [history, setHistory] = useState([]);
  const [loyalty, setLoyalty] = useState(null);
  const [pendingBookings, setPendingBookings] = useState([]);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [resumingBookingId, setResumingBookingId] = useState(null);
  const [paymentError, setPaymentError] = useState("");
  const [qrCodes, setQrCodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          pendingBookingData,
          ticketData,
          historyData,
          loyaltyData,
        ] = await Promise.all([
          getMyPendingBookings(),
          getMyTickets(),
          getTicketHistory(),
          getLoyaltyProgress(),
        ]);

        const myPendingBookings =
          pendingBookingData.bookings ?? [];

        const myTickets = ticketData.tickets ?? [];
        console.log("My tickets:", myTickets);
console.log(
  "Applied policies:",
  myTickets.map((ticket) => ({
    ticket_id: ticket.ticket_id,
    applied_policies: ticket.applied_policies,
  }))
);
        const ticketHistory = historyData.tickets ?? [];
        const loyaltyProgress = loyaltyData.loyalty ?? null;

        setPendingBookings(
          Array.isArray(myPendingBookings)
            ? myPendingBookings
            : []
        );

        setTickets(
          Array.isArray(myTickets) ? myTickets : []
        );

        setHistory(
          Array.isArray(ticketHistory)
            ? ticketHistory
            : []
        );

        setLoyalty(loyaltyProgress);

        // Generate QR codes for upcoming tickets.
        const qrEntries = await Promise.all(
          (Array.isArray(myTickets) ? myTickets : []).map(
            async (ticket) => {
              const qr = await QRCode.toDataURL(
                ticket.ticket_code,
                {
                  width: 220,
                  margin: 2,
                  errorCorrectionLevel: "H",
                }
              );

              return [ticket.ticket_id, qr];
            }
          )
        );

        setQrCodes(Object.fromEntries(qrEntries));
      } catch (err) {
        setError(err.message || "Failed to load tickets.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

   // Open the cancellation confirmation modal.
  const handleCancelBooking = (bookingId) => {
    setSelectedBookingId(bookingId);
    setShowCancelModal(true);
  };


  const handleResumePayment = async (bookingId) => {
    try {
      setResumingBookingId(bookingId);
      setPaymentError("");

      const result = await resumeOnlinePayment(bookingId);

      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }

      if (result.alreadyPaid || result.paymentPending) {
        // Refresh booking and ticket information.
        window.location.reload();
        return;
      }

      setPaymentError("Checkout URL is unavailable.");
    } catch (error) {
      setPaymentError(
        error.message || "Unable to resume payment. Please try again."
      );
    } finally {
      setResumingBookingId(null);
    }
  };


    // Confirm and process booking cancellation.
  const confirmCancelBooking = async () => {
    if (!selectedBookingId) return;

    try {
      setCancelling(true);
      setSuccessMessage("");
      setError("");

      await cancelCustomerBooking(selectedBookingId);

      setShowCancelModal(false);
      setSelectedBookingId(null);
      setSuccessMessage("Your booking has been cancelled successfully.");

      try {
        const pendingBookingData = await getMyPendingBookings();
        setPendingBookings(pendingBookingData.bookings ?? []);
      } catch (refreshError) {
        console.error("Failed to refresh pending bookings:", refreshError);
      }
    } catch (err) {
      setError(err.message || "Failed to cancel booking.");
    } finally {
      setCancelling(false);
    }
  };
  if (loading) {
    return (
      <div className="my-tickets-page">
        Loading tickets...
      </div>
    );
  }

  if (error) {
    return (
      <div className="my-tickets-page">
        <p className="error-message">{error}</p>
      </div>
    );
  }

  return (
    <main className="my-tickets-page">
      {successMessage && (
  <p className="booking-success-message">
    {successMessage}
  </p>
)}

      {/* Pending Bookings */}
      <section className="pending-bookings-section">
        <h2>Pending Bookings</h2>
        {paymentError && (
          <p className="error-message">{paymentError}</p>
        )}
        {pendingBookings.length === 0 ? (
          <p>You have no pending bookings.</p>
        ) : (
          <div className="pending-bookings-grid">
            {pendingBookings.map((booking) => (
              <article
                className="pending-booking-card"
                key={booking.booking_id}
              >
                <div className="pending-booking-header">
                  <h3>{booking.movie_title}</h3>

                  <span className="pending-status">
                    {booking.payment_method === "at_counter"
                      ? "Counter Payment"
                      : "Online Payment"}
                  </span>
                </div>

                <div className="pending-booking-info">
                  <p>
                    <strong>Booking code:</strong>{" "}
                    {booking.booking_code}
                  </p>

                  <p>
                    <strong>Showtime:</strong>{" "}
                    {booking.start_time
                      ? new Date(
                          booking.start_time
                        ).toLocaleString()
                      : "N/A"}
                  </p>

                  <p>
                    <strong>Cinema:</strong>{" "}
                    {booking.theater_name || "N/A"}
                  </p>

                  <p>
                    <strong>Room:</strong>{" "}
                    {booking.room_name || "N/A"}
                  </p>

                  <div className="pending-seats">
                    <strong>Seats:</strong>

                    <div className="pending-seat-list">
                      {booking.seats.map((seat) => (
                        <span
                          key={seat.allocation_id}
                          className="seat-item"
                        >
                          {seat.wheelchair_space_number != null
                            ? `Wheelchair space ${seat.wheelchair_space_number}`
                            : `Row ${seat.seat_row}, Seat ${seat.seat_number}`}

                          <span className="ticket-type">
                            ({formatTicketType(
                              seat.ticket_type
                            )})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <p>
                    <strong>Total amount:</strong>{" "}
                    {Number(
                      booking.total_amount
                    ).toFixed(2)} €
                  </p>

                  <p>
                    <strong>Payment method:{" "}</strong>{
                      booking.payment_method === "online"
                        ? "Online payment"
                        : "Pay at cinema counter"
                    }
                  </p>

                  <p>
                    <strong>Payment deadline:</strong>{" "}
                    {booking.expires_at
                      ? new Date(
                          booking.expires_at
                        ).toLocaleString()
                      : "N/A"}
                  </p>
                </div>

                <p className="pending-booking-note">
                  {booking.payment_method === "online"
                    ? "Complete your online payment before the booking expires."
                    : "Please pay at the cinema counter before the deadline."}
                </p>
                <div className="pending-booking-actions">
                {booking.payment_method === "online" && (
                <button
                  className="continue-payment-button"
                  onClick={() => handleResumePayment(booking.booking_id)}
                  disabled={resumingBookingId === booking.booking_id}
                >
                  {resumingBookingId === booking.booking_id
                    ? "Redirecting..."
                    : "Continue Payment"}
                </button>
                )}
                <button
                type="button"
                className="cancel-booking-button"
                onClick={() => handleCancelBooking(booking.booking_id)}
              >
                Cancel Booking
                </button>
                </div>
              
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Tickets */}
      <section className="tickets-section">
        <h2>Upcoming Tickets</h2>

        {tickets.length === 0 ? (
          <p>You have no upcoming tickets.</p>
        ) : (
          <div className="tickets-grid">
            {tickets.map((ticket) => (
              <article
                className="ticket-card"
                key={ticket.ticket_id}
              >
                <div className="ticket-info">
                  <h3>{ticket.movie_title}</h3>
                    {Array.isArray(ticket.applied_policies) &&
                      ticket.applied_policies.some(
                        (policy) => policy.type === "loyalty_discount"
                      ) && (
                        <p className="loyalty-reward-badge">
                          🎉 10th ticket reward – 50% off!
                        </p>
                      )}
                  <p>
                    <strong>Ticket code:</strong>
                    <br />
                    {ticket.ticket_code}
                  </p>

                  <p>
                    <strong>Showtime:</strong>
                    <br />
                    {ticket.start_time
                      ? new Date(
                          ticket.start_time
                        ).toLocaleString()
                      : "N/A"}
                  </p>

                  <p>
                    <strong>Cinema:</strong>{" "}
                    {ticket.theater_name || "N/A"}
                  </p>

                  <p>
                    <strong>Room:</strong>{" "}
                    {ticket.room_name || "N/A"}
                  </p>

                  <p>
                    {ticket.wheelchair_space_number != null ? (
                      <>
                        <strong>Wheelchair space:</strong>{" "}
                        {ticket.wheelchair_space_number}
                      </>
                    ) : (
                      <>
                        <strong>Seat:</strong>{" "}
                        {ticket.seat_number ?? "N/A"},
                        <strong> Row:</strong>{" "}
                        {ticket.seat_row ?? "N/A"}
                      </>
                    )}

                    <span className="ticket-type">
                      ({formatTicketType(
                        ticket.ticket_type
                      )})
                    </span>
                  </p>
                </div>

                {qrCodes[ticket.ticket_id] && (
                  <div className="ticket-qr">
                    <img
                      src={qrCodes[ticket.ticket_id]}
                      alt={`QR code for ${ticket.ticket_code}`}
                    />

                    <p>Scan at the cinema</p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Ticket History */}
      <section className="ticket-history-section">
        <h2>Ticket History</h2>

        {history.length === 0 ? (
          <p>No ticket history yet.</p>
        ) : (
          <div className="history-list">
            {history.map((ticket) => (
              <article
                className="history-card"
                key={ticket.ticket_id}
              >
                <div>
                  <h3>{ticket.movie_title}</h3>

                  <p>
                    Ticket: {ticket.ticket_code}
                  </p>

                  <p>
                    Showtime:{" "}
                    {ticket.start_time
                      ? new Date(
                          ticket.start_time
                        ).toLocaleString()
                      : "N/A"}
                  </p>

                  <p>
                    Cinema: {ticket.theater_name || "N/A"}
                  </p>

                  <p>
                    Room: {ticket.room_name || "N/A"}
                  </p>

                  <p>
                    {ticket.wheelchair_space_number != null ? (
                      <>
                        Wheelchair space:{" "}
                        {ticket.wheelchair_space_number}
                      </>
                    ) : (
                      <>
                        Seat: {ticket.seat_number ?? "N/A"},
                        Row: {ticket.seat_row ?? "N/A"}
                      </>
                    )}

                    <span className="ticket-type">
                      ({formatTicketType(
                        ticket.ticket_type
                      )})
                    </span>
                  </p>
                </div>

                <div className="history-status">
                  {ticket.booking_status === "refunded" ||
                  ticket.payment_status === "refunded"
                    ? "Refunded"
                    : "Used / Expired"}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Loyalty Progress */}
      <section className="loyalty-section">
        <h2>Loyalty Progress</h2>

        {loyalty && (
          <>
            <p>
              Qualified tickets:{" "}
              <strong>
                {loyalty.totalTickets ?? 0}
              </strong>
            </p>

            <p>
              Tickets until next reward:{" "}
              <strong>
                {loyalty.ticketsUntilReward ?? 10}
              </strong>
            </p>

            <div className="loyalty-progress-track">
              <div
                className="loyalty-progress-fill"
                style={{
                  width: `${
                    loyalty.progressPercentage ?? 0
                  }%`,
                }}
              />
            </div>

            <p>
              Every 10th qualifying ticket receives 50% off.
            </p>
            {tickets.some(
              (ticket) =>
                Array.isArray(ticket.applied_policies) &&
                ticket.applied_policies.some(
                  (policy) => policy.type === "loyalty_discount"
                )
            ) && (
              <p className="loyalty-reward-message">
                🎉 Congratulations! You received a 50% loyalty
                discount on your 10th qualifying ticket.
              </p>
            )}
          </>
        )}
      </section>
            {/* Booking Cancellation Confirmation Modal */}
      {showCancelModal && (
        <div className="cancel-modal-overlay">
          <div className="cancel-modal">
            <h2>Cancel Booking?</h2>

            <p>
              Are you sure you want to cancel this booking?
              This action cannot be undone, and all seats in
              this booking will be released.
            </p>

            <div className="cancel-modal-actions">
              <button
                type="button"
                className="cancel-modal-back-button"
                onClick={() => {
                  setShowCancelModal(false);
                  setSelectedBookingId(null);
                }}
                disabled={cancelling}
              >
                Go Back
              </button>

              <button
                type="button"
                className="cancel-modal-confirm-button"
                onClick={confirmCancelBooking}
                disabled={cancelling}
              >
                {cancelling ? "Cancelling..." : "Yes, Cancel Booking"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default MyTicketsPage;
