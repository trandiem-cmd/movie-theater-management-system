
import { useEffect, useState } from "react";
import {
  CreditCard,
  Search,
  Eye,
  X,
  Check,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
} from "lucide-react";
import {
  getCounterPayments,
  confirmCounterPayment,
} from "../../api";
import { formatDate } from "../../utils/date";
import "./StaffCounterPaymentsPage.css";

const PAGE_SIZE = 10;
const REFRESH_INTERVAL = 30000;

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getLocalDate(date) {
  if (!date) return "";

  const parts = dateFormatter.formatToParts(new Date(date));

  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;

  return `${year}-${month}-${day}`;
}

// Add or subtract days from a Helsinki date.
function addDaysToDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

// Get the first and last day of a previous calendar month.
function getMonthDateRange(monthOffset) {
  const today = getLocalDate(new Date());
  const [year, month] = today.split("-").map(Number);

  const firstDay = new Date(
    Date.UTC(year, month - 1 + monthOffset, 1)
  );

  const lastDay = new Date(
    Date.UTC(year, month + monthOffset, 0)
  );

  return {
    start: firstDay.toISOString().slice(0, 10),
    end: lastDay.toISOString().slice(0, 10),
  };
}

// Get the selected date range.
function getDateRange(filter, customStartDate, customEndDate) {
  const today = getLocalDate(new Date());

  if (filter === "90days") {
    return {
      start: addDaysToDateKey(today, -89),
      end: today,
    };
  }

  if (filter === "previousMonth") {
    return getMonthDateRange(-1);
  }

  if (filter === "twoMonthsAgo") {
    return getMonthDateRange(-2);
  }

  if (filter === "custom") {
    return {
      start: customStartDate,
      end: customEndDate,
    };
  }

  return null;
}

function formatAmount(amount) {
  return `€${Number(amount).toFixed(2)}`;
}

function formatSeats(seats) {
  return Array.isArray(seats) && seats.length > 0
    ? seats.join(", ")
    : "Seat details unavailable";
}

function StaffCounterPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Date filters
  const [dateFilter, setDateFilter] = useState("90days");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const monthOptions = [
  {
    value: "previousMonth",
    label: new Intl.DateTimeFormat("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "Europe/Helsinki",
    }).format(
      new Date(
        new Date().getFullYear(),
        new Date().getMonth() - 1,
        1
      )
    ),
  },
  {
    value: "twoMonthsAgo",
    label: new Intl.DateTimeFormat("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "Europe/Helsinki",
    }).format(
      new Date(
        new Date().getFullYear(),
        new Date().getMonth() - 2,
        1
      )
    ),
  },
];

  const [currentPage, setCurrentPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load real counter payments and refresh every 30 seconds.
  useEffect(() => {
    if (showConfirmation || confirming) return;

    let cancelled = false;
    let requestRunning = false;

    async function loadPayments() {
      if (requestRunning) return;

      requestRunning = true;
      setRefreshing(true);
      setRefreshError("");

      try {
        const response = await getCounterPayments();

        if (!cancelled) {
          setPayments(response.data);
          setLoadError("");
          setLastUpdated(new Date());
        }
      } catch (error) {
        if (!cancelled) {
          setRefreshError(error.message);
          setLoadError(error.message);
        }
      } finally {
        requestRunning = false;

        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    loadPayments();

    const interval = setInterval(
      loadPayments,
      REFRESH_INTERVAL
    );

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [refreshKey, showConfirmation, confirming]);

  
  const selectedPayment = payments.find(
    (payment) => payment.id === selectedId
  );

  // Get the selected booking creation date range.
  const dateRange = getDateRange(
    dateFilter,
    customStartDate,
    customEndDate
  );

  // Apply the selected date range to all payments.
  // Summary cards and the table use this same date range.
  const dateFilteredPayments = payments.filter((payment) => {
    const paymentDate = getLocalDate(payment.createdAt);

    return (
      !dateRange ||
      (
        (!dateRange.start || paymentDate >= dateRange.start) &&
        (!dateRange.end || paymentDate <= dateRange.end)
      )
    );
  });

  // Summary statistics follow the selected date range.
  const pendingPayments = dateFilteredPayments.filter(
    (payment) => payment.status === "pending"
  );

  const paidPayments = dateFilteredPayments.filter(
    (payment) => payment.status === "paid"
  );

  const outstandingAmount = pendingPayments.reduce(
    (total, payment) => total + Number(payment.amount),
    0
  );

  // Search and payment status filters apply to the table.
  const filteredPayments = dateFilteredPayments.filter((payment) => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch = [
      payment.reference,
      payment.customer,
      payment.customerEmail,
      payment.movie,
    ].some((value) =>
      String(value ?? "").toLowerCase().includes(searchText)
    );

    const matchesStatus =
      statusFilter === "all" ||
      payment.status === statusFilter;

    return matchesSearch && matchesStatus;
  });


  // Pagination.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredPayments.length / PAGE_SIZE)
  );

  const activePage = Math.min(currentPage, totalPages);
  const startIndex = (activePage - 1) * PAGE_SIZE;

  const paginatedPayments = filteredPayments.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  useEffect(() => {
    setCurrentPage((previous) =>
      Math.min(previous, totalPages)
    );
  }, [totalPages]);

  const firstPage = Math.max(
    1,
    Math.min(activePage - 2, totalPages - 4)
  );

  const pageNumbers = Array.from(
    {
      length: Math.min(5, totalPages),
    },
    (_, index) => firstPage + index
  );

  function handleRefresh() {
    setRefreshKey((previous) => previous + 1);
  }

  function handleView(payment) {
    setSelectedId(payment.id);
    setError("");
    setSuccess("");
    setShowConfirmation(false);
  }

  function handleClose() {
    if (confirming) return;

    setSelectedId(null);
    setError("");
    setSuccess("");
    setShowConfirmation(false);
  }

  function validatePayment() {
    if (
      !selectedPayment ||
      selectedPayment.status !== "pending"
    ) {
      setError("This payment cannot be confirmed.");
      return false;
    }

    if (
      !selectedPayment.expiresAt ||
      new Date(selectedPayment.expiresAt).getTime() <= Date.now()
    ) {
      setError("This booking has expired.");
      return false;
    }

    if (refreshError) {
      setError("Refresh the payment details before confirming.");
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

  // Confirm the payment using the backend API.
  async function handleConfirmPayment() {
    if (confirming) return;

    if (!validatePayment()) {
      setShowConfirmation(false);
      handleRefresh();
      return;
    }

    setConfirming(true);
    setError("");
    setSuccess("");

    try {
      const response = await confirmCounterPayment(selectedPayment.id);

      // Update the confirmed payment immediately.
      setPayments((previous) =>
        previous.map((payment) =>
          payment.id === selectedId
            ? {
                ...payment,
                status: "paid",
                bookingStatus: "confirmed",
                paymentStatus: "success",
              }
            : payment
        )
      );

      setShowConfirmation(false);

      if (response.data.emailSent) {
        setSuccess(
          "Payment successfully confirmed. Tickets have been emailed to the customer."
        );
      } else {
        setSuccess(
          "Payment successfully confirmed. Tickets were issued, but email delivery could not be confirmed."
        );
      }
    } catch (error) {
      setError(error.message);
      setShowConfirmation(false);
    } finally {
      setConfirming(false);
      handleRefresh();
    }
  }

  const controlsDisabled = confirming || showConfirmation;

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
          <h2>{lastUpdated ? pendingPayments.length : "—"}</h2>
          <p>Bookings awaiting payment</p>
        </div>

        <div className="staff-stat-card">
          <h3>Paid Payments</h3>
          <h2>{lastUpdated ? paidPayments.length : "—"}</h2>
          <p>Successfully paid at the counter</p>
        </div>

        <div className="staff-stat-card">
          <h3>Outstanding Amount</h3>
          <h2>
            {lastUpdated
              ? formatAmount(outstandingAmount)
              : "—"}
          </h2>
          <p>Total amount to be collected</p>
        </div>
      </div>

     {/* Date filters */}
<div className="staff-reservation-date-filter">
  <button
    type="button"
    className={dateFilter === "all" ? "active" : ""}
    onClick={() => {
      setDateFilter("all");
      setCurrentPage(1);
    }}
  >
    ALL
  </button>

  <button
    type="button"
    className={dateFilter === "90days" ? "active" : ""}
    onClick={() => {
      setDateFilter("90days");
      setCurrentPage(1);
    }}
  >
    Past 90 Days
  </button>

  <button
    type="button"
    className={dateFilter === "previousMonth" ? "active" : ""}
    onClick={() => {
      setDateFilter("previousMonth");
      setCurrentPage(1);
    }}
  >
    {monthOptions[0].label}
  </button>

  <button
    type="button"
    className={dateFilter === "twoMonthsAgo" ? "active" : ""}
    onClick={() => {
      setDateFilter("twoMonthsAgo");
      setCurrentPage(1);
    }}
  >
    {monthOptions[1].label}
  </button>

  <button
    type="button"
    className={dateFilter === "custom" ? "active" : ""}
    onClick={() => {
      setDateFilter("custom");
      setCurrentPage(1);
    }}
  >
    <CalendarDays size={18} />
    Customize date
  </button>
</div>

      {/* Custom date range inputs */}
      {dateFilter === "custom" && (
        <div className="staff-reservation-custom-date">
          <label>
            From
            <input
              type="date"
              value={customStartDate}
              max={customEndDate || undefined}
              onChange={(e) => {
                setCustomStartDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={customEndDate}
              min={customStartDate || undefined}
              onChange={(e) => {
                setCustomEndDate(e.target.value);
                setCurrentPage(1);
              }}
            />
          </label>
        </div>
      )}

      {/* Search, status and manual refresh */}
      <div className="staff-reservation-filters">
        <div className="staff-reservation-search">
          <Search size={20} />

          <input
            type="text"
            placeholder="Search by booking reference, customer or movie..."
            aria-label="Search counter payments"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <select
          aria-label="Filter by payment status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Payment Statuses</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
          <option value="refunded">Refunded</option>
        </select>

        <button
          className="staff-reservation-view"
          onClick={handleRefresh}
          disabled={refreshing || controlsDisabled}
        >
          <RefreshCw size={16} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Last updated */}
      {lastUpdated && (
        <div className="counter-payment-refresh-info">
          <span>
            Last updated: {formatDate(lastUpdated)}
          </span>
        </div>
      )}

      {refreshError && lastUpdated && (
        <p className="counter-payment-error" role="alert">
          Unable to refresh payments. Displayed information may
          be outdated. Refresh before confirming a payment.
        </p>
      )}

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
              {loading ? (
                <tr>
                  <td colSpan={7} className="staff-reservation-empty">
                    Loading counter payments...
                  </td>
                </tr>
              ) : loadError && !lastUpdated ? (
                <tr>
                  <td colSpan={7} className="staff-reservation-empty">
                    <p>{loadError}</p>

                    <button
                      className="staff-reservation-view"
                      onClick={handleRefresh}
                      disabled={refreshing}
                    >
                      Try Again
                    </button>
                  </td>
                </tr>
              ) : (
                <>
                  {paginatedPayments.map((payment) => (
                    <tr
                      key={payment.paymentId}
                      className={
                        selectedId === payment.id
                          ? "selected-reservation"
                          : ""
                      }
                    >
                      <td>{payment.reference}</td>
                      <td>{payment.customer}</td>
                      <td>{payment.movie}</td>
                      <td>{formatDate(payment.showtime)}</td>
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
                          disabled={controlsDisabled}
                        >
                          <Eye size={16} />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredPayments.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="staff-reservation-empty"
                      >
                        No counter payments found.
                      </td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>

          {/* Pagination */}
          {!loading && lastUpdated && (
            <div className="counter-payment-table-footer">
              <span>
                Showing{" "}
                {filteredPayments.length === 0
                  ? 0
                  : startIndex + 1}
                –
                {Math.min(
                  startIndex + PAGE_SIZE,
                  filteredPayments.length
                )}{" "}
                of {filteredPayments.length} results
              </span>

              {totalPages > 1 && (
                <div className="counter-payment-pagination">
                  <button
                    aria-label="Previous page"
                    disabled={
                      activePage === 1 || controlsDisabled
                    }
                    onClick={() =>
                      setCurrentPage(activePage - 1)
                    }
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {firstPage > 1 && (
                    <>
                      <button
                        disabled={controlsDisabled}
                        onClick={() => setCurrentPage(1)}
                      >
                        1
                      </button>

                      {firstPage > 2 && <span>...</span>}
                    </>
                  )}

                  {pageNumbers.map((page) => (
                    <button
                      key={page}
                      className={
                        activePage === page ? "active" : ""
                      }
                      aria-current={
                        activePage === page ? "page" : undefined
                      }
                      disabled={controlsDisabled}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  ))}

                  {pageNumbers[pageNumbers.length - 1] <
                    totalPages && (
                    <>
                      {pageNumbers[pageNumbers.length - 1] <
                        totalPages - 1 && <span>...</span>}

                      <button
                        disabled={controlsDisabled}
                        onClick={() =>
                          setCurrentPage(totalPages)
                        }
                      >
                        {totalPages}
                      </button>
                    </>
                  )}

                  <button
                    aria-label="Next page"
                    disabled={
                      activePage === totalPages ||
                      controlsDisabled
                    }
                    onClick={() =>
                      setCurrentPage(activePage + 1)
                    }
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Booking and payment details */}
        {selectedPayment && (
          <aside className="staff-reservation-details">
            <div className="staff-reservation-details-header">
              <h2>Booking & Payment Details</h2>

              <button
                aria-label="Close payment details"
                onClick={handleClose}
                disabled={controlsDisabled}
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
              <span>Customer Email</span>
              <p>{selectedPayment.customerEmail}</p>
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
              <p>{formatDate(selectedPayment.showtime)}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Seats</span>
              <p>{formatSeats(selectedPayment.seats)}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Tickets</span>
              <p>{selectedPayment.ticketCount}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Payment Deadline</span>
              <p>
                {formatDate(selectedPayment.expiresAt) || "—"}
              </p>
            </div>

            <div className="staff-reservation-detail">
              <span>Booking Status</span>
              <p className="counter-payment-booking-status">
                {selectedPayment.bookingStatus}
              </p>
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

            {selectedPayment.paidAt && (
              <div className="staff-reservation-detail">
                <span>Paid At</span>
                <p>{formatDate(selectedPayment.paidAt)}</p>
              </div>
            )}

            <div className="counter-payment-amount">
              <span>Expected Amount</span>
              <strong>
                {formatAmount(selectedPayment.amount)}
              </strong>
            </div>

            {/* Only pending payments can be confirmed */}
            {selectedPayment.status === "pending" && (
              <div className="counter-payment-form">
                <p>
                  The customer must pay the expected amount shown above.
                </p>

                <button
                  className="counter-payment-confirm"
                  onClick={handleConfirmRequest}
                  disabled={
                    controlsDisabled ||
                    refreshing ||
                    Boolean(refreshError)
                  }
                >
                  <Check size={18} />
                  Confirm Payment
                </button>
              </div>
            )}

            {error && (
              <p className="counter-payment-error" role="alert">
                {error}
              </p>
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

            {selectedPayment.status === "expired" && (
              <p className="counter-payment-error">
                The payment deadline has passed. This booking
                can no longer be paid at the counter.
              </p>
            )}

            {selectedPayment.status === "cancelled" && (
              <p className="counter-payment-error">
                This booking has been cancelled.
              </p>
            )}

            <button
              className="counter-payment-close"
              onClick={handleClose}
              disabled={controlsDisabled}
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
                {formatAmount(selectedPayment.amount)}
              </strong>{" "}
              for booking{" "}
              <strong>{selectedPayment.reference}</strong>?
            </p>

            <p>
              The booking will be confirmed and tickets will be
              issued after successful payment confirmation.
            </p>

            <div className="counter-payment-modal-actions">
              <button
                className="counter-payment-close"
                disabled={confirming}
                autoFocus
                onClick={() => {
                  setShowConfirmation(false);
                  handleRefresh();
                }}
              >
                Go Back
              </button>

              <button
                className="counter-payment-confirm"
                onClick={handleConfirmPayment}
                disabled={confirming}
              >
                <Check size={18} />
                {confirming
                  ? "Confirming..."
                  : "Confirm Payment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffCounterPaymentsPage;
