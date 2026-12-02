
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  getMyTickets,
  getTicketHistory,
  getLoyaltyProgress,
} from "../../api";

import "./MyTicketsPage.css";

function MyTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [history, setHistory] = useState([]);
  const [loyalty, setLoyalty] = useState(null);

  const [qrCodes, setQrCodes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError("");

        const [ticketData, historyData, loyaltyData] =
          await Promise.all([
            getMyTickets(),
            getTicketHistory(),
            getLoyaltyProgress(),
          ]);

        const myTickets = ticketData.tickets ?? [];
        const ticketHistory = historyData.tickets ?? [];
        const loyaltyProgress = loyaltyData.loyalty ?? null;

        setTickets(Array.isArray(myTickets) ? myTickets : []);
        setHistory(Array.isArray(ticketHistory) ? ticketHistory : []);
        setLoyalty(loyaltyProgress);

        const qrEntries = await Promise.all(
          (Array.isArray(myTickets) ? myTickets : []).map(
            async (ticket) => {
              const qr = await QRCode.toDataURL(ticket.ticket_code, {
                width: 220,
                margin: 2,
                errorCorrectionLevel: "H",
              });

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

  if (loading) {
    return <div className="my-tickets-page">Loading tickets...</div>;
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

                  <p>
                    <strong>Ticket code:</strong>{" "} <br></br>
                    {ticket.ticket_code}
                  </p>

                  <p>
                    <strong>Showtime:</strong>{" "} <br></br>
                    {ticket.start_time
                      ? new Date(ticket.start_time).toLocaleString()
                      : "N/A"}
                  </p>
                      <p>
                    <strong>Cinema: </strong>
                     {ticket.theater_name || "N/A"}
                  </p>

                  <p>
                    <strong>Room:</strong>{" "}
                    {ticket.room_name || "N/A"}
                  </p>

                  <p>
                    {ticket.wheelchair_space_number != null ? (
                      <>
                        <strong>Wheelchair space:</strong> {ticket.wheelchair_space_number}
                      </>
                    ) : (
                      <>
                        <strong>Seat:</strong> {ticket.seat_number},
                        <strong> Row:</strong> {ticket.seat_row}
                      </>
                    )}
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
                  <p>Ticket: {ticket.ticket_code}</p>
                  <p>
                    Showtime:{" "}
                    {ticket.start_time
                      ? new Date(ticket.start_time).toLocaleString()
                      : "N/A"}
                  </p>
                  <p>Cinema: {ticket.theater_name || "N/A"}</p>
                  <p>Room: {ticket.room_name || "N/A"}</p>
                  <p>
                    {ticket.wheelchair_space_number != null ? (
                      <>Wheelchair space: {ticket.wheelchair_space_number}</>
                    ) : (
                      <>Seat: {ticket.seat_number ?? "N/A"}, Row: {ticket.seat_row ?? "N/A"}</>
                    )}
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
            <section className="loyalty-section">
        <h2>Loyalty Progress</h2>

        {loyalty && (
          <>
            <p>
              Qualified tickets:{" "}
              <strong>{loyalty.totalTickets ?? 0}</strong>
            </p>

            <p>
              Tickets until next reward:{" "}
              <strong>{loyalty.ticketsUntilReward ?? 10}</strong>
            </p>

            <div className="loyalty-progress-track">
              <div
                className="loyalty-progress-fill"
                style={{
                  width: `${loyalty.progressPercentage ?? 0}%`,
                }}
              />
            </div>

            <p>
              Every 10th qualifying ticket receives 50% off.
            </p>
          </>
        )}
      </section>
    </main>
  );
}

export default MyTicketsPage;
