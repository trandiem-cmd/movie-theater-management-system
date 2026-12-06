
import { useEffect, useRef, useState } from "react";
import {
  ScanLine,
  CheckCircle,
  XCircle,
  AlertCircle,
  Camera,
  CameraOff,
} from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";

import { validateTicket } from "../../api";
import { formatDate } from "../../utils/date";
import "./StaffTicketValidationPage.css";

function StaffTicketValidationPage() {
  const [ticketCode, setTicketCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState("");

  const scannerRef = useRef(null);
  const scanHandledRef = useRef(false);

  // Stop the camera scanner.
  async function stopScanner() {
    const scanner = scannerRef.current;

    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }

        scanner.clear();
      } catch (error) {
        console.error("Failed to stop scanner:", error);
      }
    }

    scannerRef.current = null;
    setScannerOpen(false);
  }

  // Validate a scanned ticket automatically.
  async function handleScannedTicket(decodedText) {
    setTicketCode(decodedText);
    setLoading(true);
    setResult(null);

    try {
      const data = await validateTicket(decodedText.trim());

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

  // Start the QR code scanner.
  async function startScanner() {
    setScannerError("");
    setResult(null);
    setTicketCode("");
    scanHandledRef.current = false;

    const scanner = new Html5Qrcode("ticket-qr-reader");
    scannerRef.current = scanner;

    setScannerOpen(true);

    try {
      await new Promise((resolve) =>
        requestAnimationFrame(resolve)
      );

      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        async (decodedText) => {
          if (scanHandledRef.current) return;

          scanHandledRef.current = true;

          // Stop camera and immediately validate.
          await stopScanner();
          await handleScannedTicket(decodedText);
        },
        () => {}
      );
    } catch (error) {
      console.error("Camera scanner error:", error);

      scannerRef.current = null;
      setScannerOpen(false);

      setScannerError(
        "Could not access the camera. Please allow camera permission and try again."
      );
    }
  }

  // Stop camera when leaving the page.
  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;

      if (scanner) {
        if (scanner.isScanning) {
          scanner
            .stop()
            .then(() => scanner.clear())
            .catch((error) => {
              console.error("Scanner cleanup failed:", error);
            });
        } else {
          try {
            scanner.clear();
          } catch (error) {
            console.error("Scanner cleanup failed:", error);
          }
        }
      }
    };
  }, []);

  // Validate manually entered ticket code.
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
    setScannerError("");
  }

  const ticket = result?.ticket;

  // Shared validation result display.
  function renderValidationResult() {
    if (!result) return null;

    return (
      <div
        className={`ticket-validation-result ${result.status.toLowerCase()}`}
      >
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

            <p>
              <strong>Ticket Code:</strong> {ticket.ticket_code}
            </p>

            <p>
              <strong>Movie:</strong> {ticket.movie_title}
            </p>

            <p>
              <strong>Cinema:</strong> {ticket.theater_name}
            </p>

            <p>
              <strong>Room:</strong> {ticket.room_name}
            </p>

            <p>
              <strong>Showtime:</strong>{" "}
              {ticket.start_time
                ? formatDate(ticket.start_time)
                : "Not available"}
            </p>

            <p>
              <strong>Seat:</strong>{" "}
              {ticket.wheelchair_space_number != null
                ? `Wheelchair space ${ticket.wheelchair_space_number}`
                : ticket.seat_row != null &&
                  ticket.seat_number != null
                ? `Row ${ticket.seat_row}, Seat ${ticket.seat_number}`
                : "Not available"}
            </p>
            <p>
  <strong>Ticket Type:</strong>{" "}
  {ticket.ticket_type
    ? ticket.ticket_type.charAt(0).toUpperCase() +
      ticket.ticket_type.slice(1).toLowerCase()
    : "Not available"}
</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="staff-ticket-validation">

    {/* Page Header */}
<div className="ticket-validation-header">
  <div className="ticket-validation-title-row">
    <ScanLine size={34} />
    <h1>Ticket Validation</h1>
  </div>

  <p>
    Scan a customer's ticket QR code or enter the ticket code manually.
  </p>
</div>
      

      {/* Option 1: Main QR Scanner */}
      <div className="ticket-validation-method">
        <h3>
          <Camera size={20} />
          1. Scan Ticket QR Code
        </h3>

        <p>
          Scan the QR code on the customer's e-ticket using the camera.
        </p>

        <div className="ticket-scanner-section">
          {!scannerOpen ? (
            <button
              type="button"
              className="scan-ticket-button"
              onClick={startScanner}
              disabled={loading}
            >
              <Camera size={20} />
              Start Scanner
            </button>
          ) : (
            <button
              type="button"
              className="ticket-clear-button"
              onClick={stopScanner}
              disabled={loading}
            >
              <CameraOff size={20} />
              Stop Scanner
            </button>
          )}

          {scannerError && (
            <p className="scanner-error">{scannerError}</p>
          )}

          <div
            id="ticket-qr-reader"
            style={{
              display: scannerOpen ? "block" : "none",
              width: "100%",
              maxWidth: "500px",
              minHeight: scannerOpen ? "300px" : "0",
              marginTop: "15px",
            }}
          />
        </div>

        {loading && (
          <p className="scanner-status">
            Checking scanned ticket...
          </p>
        )}
      </div>

      {/* Validation result appears directly below scanner */}
      {renderValidationResult()}

      {/* Option 2: Optional manual backup */}
      <div className="ticket-validation-method">
        <h3>
          <ScanLine size={20} />
          2. Enter Ticket Code Manually
          <span className="optional-label">Optional</span>
        </h3>

        <p>
          Use this option only if the QR scanner is unavailable.
        </p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="ticket-code">
            Ticket Code
          </label>

          <input
            id="ticket-code"
            type="text"
            value={ticketCode}
            onChange={(event) => setTicketCode(event.target.value)}
            placeholder="Enter ticket code (e.g. RIO-ABC123)"
            disabled={loading}
          />

          <div className="ticket-validation-actions">
            <button
              type="submit"
              disabled={loading || !ticketCode.trim()}
            >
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
    </div>
  );
}

export default StaffTicketValidationPage;
