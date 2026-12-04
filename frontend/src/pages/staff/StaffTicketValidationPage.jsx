
import { useState } from "react";
import { ScanLine, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { validateTicket } from "../../api";
import { formatDate } from "../../utils/date";
import "./StaffTicketValidationPage.css";

function StaffTicketValidationPage() {
  const [ticketCode, setTicketCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!ticketCode.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      const data = await validateTicket(ticketCode.trim());

      setResult({
        status: data.status || "VALID",
        message: data.message || "Ticket successfully validated.",
        ticket: data.ticket || null,
      });
    } catch (error) {
      setResult({
        status: error.validationStatus || "ERROR",
        message: error.message || "Something went wrong.",
        ticket: error.ticket || null,
      });
    } finally {
      setLoading(false);
    }
  }

  function handleClear() {
    setTicketCode("");
    setResult(null);
  }

  const ticket = result?.ticket;

  return (
    <div className="staff-ticket-validation">
      <div className="ticket-validation-header">
        <ScanLine size={30} />
        <div>
          <h1>Ticket Validation</h1>
          <p>Enter a ticket code to verify it before cinema entry.</p>
        </div>
      </div>

      <div className="ticket-validation-card">
        <h2>Validate Ticket</h2>

        <form onSubmit={handleSubmit}>
          <label htmlFor="ticket-code">Ticket Code</label>

          <input
            id="ticket-code"
            type="text"
            value={ticketCode}
            onChange={(event) => setTicketCode(event.target.value)}
            placeholder="Enter ticket code (e.g. RIO-ABC123)"
            disabled={loading}
          />

          <div className="ticket-validation-actions">
            <button type="submit" disabled={loading || !ticketCode.trim()}>
              {loading ? "Checking..." : "Validate Ticket"}
            </button>

            <button
              type="button"
              className="ticket-clear-button"
              onClick={handleClear}
              disabled={loading}
            >
              Clear
            </button>
          </div>
        </form>
      </div>

      {result && (
        <div className={`ticket-validation-result ${result.status.toLowerCase()}`}>
          <div className="ticket-result-heading">
            {result.status === "VALID" ? (
              <CheckCircle size={26} />
            ) : result.status === "ALREADY_USED" ? (
              <AlertCircle size={26} />
            ) : (
              <XCircle size={26} />
            )}

            <h2>
              {result.status === "VALID"
                ? "VALID TICKET"
                : result.status === "ALREADY_USED"
                ? "ALREADY USED"
                : result.status === "INVALID"
                ? "INVALID TICKET"
                : "VALIDATION ERROR"}
            </h2>
          </div>

          <p>{result.message}</p>

          {ticket && (
            <div className="ticket-validation-details">
              <h3>Ticket Details</h3>

              <p><strong>Ticket Code:</strong> {ticket.ticket_code}</p>
              <p><strong>Movie:</strong> {ticket.movie_title}</p>
              <p><strong>Cinema:</strong> {ticket.theater_name}</p>
              <p><strong>Room:</strong> {ticket.room_name}</p>
              <p>
                <strong>Showtime:</strong>{" "}
                {ticket.start_time ? formatDate(ticket.start_time) : "Not available"}
              </p>
              <p>
                <strong>Seat:</strong>{" "}
                {ticket.wheelchair_space_number != null
                  ? `Wheelchair space ${ticket.wheelchair_space_number}`
                  : ticket.seat_row != null && ticket.seat_number != null
                  ? `Row ${ticket.seat_row}, Seat ${ticket.seat_number}`
                  : "Not available"}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default StaffTicketValidationPage;
