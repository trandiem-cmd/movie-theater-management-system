import { useState } from "react";
import { CreditCard, Search, Eye, X, Check } from "lucide-react";
import "./StaffCounterPaymentsPage.css";

// Temporary data for frontend development
const samplePayments = [
  {
    id: 1,
    reference: "RIO-10045",
    customer: "Emma Wilson",
    movie: "Avengers: Doomsday",
    theater: "Cinema RIO Oulu",
    room: "Auditorium 1",
    date: "2026-12-01",
    showtime: "18:00",
    seats: "Row 3, Seats 5, 6",
    tickets: "2 × Regular",
    amount: 24,
    status: "pending",
  },
  {
    id: 2,
    reference: "RIO-10046",
    customer: "Daniel Smith",
    movie: "Avatar: Fire and Ash",
    theater: "Cinema RIO Tampere",
    room: "Auditorium 2",
    date: "2026-12-01",
    showtime: "20:30",
    seats: "Row 5, Seats 7, 8",
    tickets: "2 × Regular",
    amount: 24,
    status: "pending",
  },
  {
    id: 3,
    reference: "RIO-10042",
    customer: "Sarah Johnson",
    movie: "Wicked",
    theater: "Cinema RIO Oulu",
    room: "Auditorium 2",
    date: "2026-12-02",
    showtime: "17:00",
    seats: "Row 2, Seats 3, 4",
    tickets: "1 × Regular, 1 × Child",
    amount: 18,
    status: "paid",
  },
  {
    id: 4,
    reference: "RIO-10040",
    customer: "Michael Brown",
    movie: "Zootopia 2",
    theater: "Cinema RIO Tampere",
    room: "Auditorium 1",
    date: "2026-12-02",
    showtime: "15:30",
    seats: "Row 4, Seats 1, 2",
    tickets: "2 × Regular",
    amount: 20,
    status: "paid",
  },
];

function StaffCounterPaymentsPage() {
  const [payments, setPayments] = useState(samplePayments);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [receivedAmount, setReceivedAmount] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedPayment = payments.find(
    (payment) => payment.id === selectedId
  );

  const pendingPayments = payments.filter(
    (payment) => payment.status === "pending"
  );

  const paidPayments = payments.filter(
    (payment) => payment.status === "paid"
  );

  const outstandingAmount = pendingPayments.reduce(
    (total, payment) => total + payment.amount,
    0
  );

  const filteredPayments = payments.filter((payment) => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      payment.reference.toLowerCase().includes(searchText) ||
      payment.customer.toLowerCase().includes(searchText) ||
      payment.movie.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === "all" ||
      payment.status === statusFilter;

    const matchesDate =
      !dateFilter || payment.date === dateFilter;

    return matchesSearch && matchesStatus && matchesDate;
  });

  function formatAmount(amount) {
    return `€${amount.toFixed(2)}`;
  }

  function handleView(payment) {
    setSelectedId(payment.id);
    setReceivedAmount("");
    setError("");
    setSuccess("");
    setShowConfirmation(false);
  }

  function handleClose() {
    setSelectedId(null);
    setReceivedAmount("");
    setError("");
    setSuccess("");
    setShowConfirmation(false);
  }

  function validatePayment() {
    if (!selectedPayment || selectedPayment.status !== "pending") {
      setError("This payment cannot be confirmed.");
      return false;
    }

    if (
      receivedAmount.trim() === "" ||
      !/^\d+(\.\d{1,2})?$/.test(receivedAmount) ||
      !Number.isFinite(Number(receivedAmount)) ||
      Number(receivedAmount) <= 0
    ) {
      setError("Please enter a valid received amount.");
      return false;
    }

    if (
      Math.round(Number(receivedAmount) * 100) !==
      Math.round(selectedPayment.amount * 100)
    ) {
      setError(
        "Received amount must match the expected payment amount."
      );
      return false;
    }

    setError("");
    return true;
  }

  function handleConfirmRequest() {
    if (validatePayment()) {
      setShowConfirmation(true);
    }
  }

  // Temporary frontend confirmation.
  // Replace with the payment API during backend integration.
  function handleConfirmPayment() {
    if (!validatePayment()) {
      setShowConfirmation(false);
      return;
    }

    setPayments((previous) =>
      previous.map((payment) =>
        payment.id === selectedId
          ? { ...payment, status: "paid" }
          : payment
      )
    );

    setShowConfirmation(false);
    setSuccess("Payment successfully confirmed (demo).");
    setError("");
  }

  return (
    <div className="staff-counter-payments">
      <div className="staff-counter-header">
        <h1>
          <CreditCard size={28} />
          Counter Payments
        </h1>

        <p>
          Confirm customer counter payments and update booking status.
        </p>
      </div>

      {/* Statistics cards */}
      <div className="staff-stat-grid">
        <div className="staff-stat-card">
          <h3>Pending Payments</h3>
          <h2>{pendingPayments.length}</h2>
          <p>Bookings awaiting payment</p>
        </div>

        <div className="staff-stat-card">
          <h3>Paid Payments</h3>
          <h2>{paidPayments.length}</h2>
          <p>Successfully paid at the counter</p>
        </div>

        <div className="staff-stat-card">
          <h3>Outstanding Amount</h3>
          <h2>{formatAmount(outstandingAmount)}</h2>
          <p>Total amount to be collected</p>
        </div>
      </div>

      {/* Payment filters */}
      <div className="staff-reservation-filters">
        <div className="staff-reservation-search">
          <Search size={20} />

          <input
            type="text"
            placeholder="Search by booking reference, customer or movie..."
            aria-label="Search counter payments"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by payment status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Payment Statuses</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
        </select>

        <input
          type="date"
          aria-label="Filter by showtime date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />
      </div>

      {/* Payments table and details */}
      <div
        className={`staff-reservation-content ${
          selectedPayment ? "has-details" : ""
        }`}
      >
        <div className="staff-reservation-table-wrapper">
          <table className="staff-reservation-table">
            <thead>
              <tr>
                <th>Booking Ref.</th>
                <th>Customer</th>
                <th>Movie</th>
                <th>Showtime</th>
                <th>Amount</th>
                <th>Payment Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredPayments.map((payment) => (
                <tr
                  key={payment.id}
                  className={
                    selectedId === payment.id
                      ? "selected-reservation"
                      : ""
                  }
                >
                  <td>{payment.reference}</td>
                  <td>{payment.customer}</td>
                  <td>{payment.movie}</td>

                  <td>
                    {payment.date}
                    <small>{payment.showtime}</small>
                  </td>

                  <td>{formatAmount(payment.amount)}</td>

                  <td>
                    <span
                      className={`counter-payment-status ${payment.status}`}
                    >
                      {payment.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="staff-reservation-view"
                      onClick={() => handleView(payment)}
                    >
                      <Eye size={16} />
                      View
                    </button>
                  </td>
                </tr>
              ))}

              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={7} className="staff-reservation-empty">
                    No counter payments found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="counter-payment-table-footer">
            Showing {filteredPayments.length} of {payments.length} results
          </div>
        </div>

        {/* Booking and payment details */}
        {selectedPayment && (
          <aside className="staff-reservation-details">
            <div className="staff-reservation-details-header">
              <h2>Booking & Payment Details</h2>

              <button
                aria-label="Close payment details"
                onClick={handleClose}
              >
                <X size={20} />
              </button>
            </div>

            <div className="staff-reservation-detail">
              <span>Booking Reference</span>
              <p>{selectedPayment.reference}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Customer</span>
              <p>{selectedPayment.customer}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Movie</span>
              <p>{selectedPayment.movie}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Theater</span>
              <p>{selectedPayment.theater}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Auditorium</span>
              <p>{selectedPayment.room}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Showtime</span>
              <p>
                {selectedPayment.date} at {selectedPayment.showtime}
              </p>
            </div>

            <div className="staff-reservation-detail">
              <span>Seats</span>
              <p>{selectedPayment.seats}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Tickets</span>
              <p>{selectedPayment.tickets}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Payment Status</span>
              <p>
                <span
                  className={`counter-payment-status ${selectedPayment.status}`}
                >
                  {selectedPayment.status}
                </span>
              </p>
            </div>

            <div className="counter-payment-amount">
              <span>Expected Amount</span>
              <strong>{formatAmount(selectedPayment.amount)}</strong>
            </div>

            {/* Only pending payments can be confirmed */}
            {selectedPayment.status === "pending" && (
              <div className="counter-payment-form">
                <label htmlFor="received-amount">
                  Received Amount (€) *
                </label>

                <input
                  id="received-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={receivedAmount}
                  onChange={(e) => {
                    setReceivedAmount(e.target.value);
                    setError("");
                  }}
                />

                {error && (
                  <p className="counter-payment-error" role="alert">
                    {error}
                  </p>
                )}

                <button
                  className="counter-payment-confirm"
                  onClick={handleConfirmRequest}
                >
                  <Check size={18} />
                  Confirm Payment
                </button>
              </div>
            )}

            {success && (
              <p className="counter-payment-success" role="status">
                {success}
              </p>
            )}

            {selectedPayment.status === "paid" && !success && (
              <p className="counter-payment-success">
                This booking has already been paid.
              </p>
            )}

            <button
              className="counter-payment-close"
              onClick={handleClose}
            >
              Close
            </button>
          </aside>
        )}
      </div>

      {/* Payment confirmation popup */}
      {showConfirmation && selectedPayment && (
        <div className="counter-payment-modal-overlay">
          <div
            className="counter-payment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
          >
            <h2 id="confirmation-title">
              Confirm Counter Payment
            </h2>

            <p>
              Are you sure you want to confirm the payment of{" "}
              <strong>
                {formatAmount(Number(receivedAmount))}
              </strong>{" "}
              for booking{" "}
              <strong>{selectedPayment.reference}</strong>?
            </p>

            <p>
              The booking will be confirmed after successful payment
              confirmation.
            </p>

            <div className="counter-payment-modal-actions">
              <button
                className="counter-payment-close"
                onClick={() => setShowConfirmation(false)}
              >
                Go Back
              </button>

              <button
                className="counter-payment-confirm"
                onClick={handleConfirmPayment}
              >
                <Check size={18} />
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffCounterPaymentsPage;