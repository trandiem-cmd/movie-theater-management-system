
import { useEffect, useState } from "react";
import {
  CalendarDays,
  CalendarClock,
  Search,
  Eye,
  X,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { getReservations, cancelReservation } from "../../api";
import { formatDate } from "../../utils/date";
import "./StaffReservationsPage.css";

const PAGE_SIZE = 10;

// Format the showtime date for the date filter.
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getLocalDate(value) {
  const parts = dateFormatter.formatToParts(new Date(value));

  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;

  return `${year}-${month}-${day}`;
}

// Add or subtract days from a date.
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

// Format regular seats and wheelchair spaces.
function formatSeats(seats) {
  return seats?.length
    ? seats.join(", ")
    : "Seat details unavailable";
}

function StaffReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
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

  const [selectedId, setSelectedId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const [showConfirmation, setShowConfirmation] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelSuccess, setCancelSuccess] = useState("");

  // Load reservations initially and when manually refreshed.
  useEffect(() => {
    if (showConfirmation || cancelling) {
      setRefreshing(false);
      return;
    }

    let cancelled = false;

    async function loadReservations() {
      if (lastUpdated) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const response = await getReservations();

        if (!cancelled) {
          setReservations(response.data);
          setLastUpdated(new Date());
          setError("");
          setRefreshError("");
        }
      } catch (error) {
        if (!cancelled) {
          if (lastUpdated) {
            setRefreshError(
              "Could not refresh reservations. Displaying last loaded data."
            );
          } else {
            setError(
              error.message || "Failed to load reservations"
            );
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    loadReservations();

    return () => {
      cancelled = true;
    };
  }, [refreshKey, showConfirmation, cancelling]);

  // Keep the selected reservation synchronized with refreshed data.
  const selectedReservation = reservations.find(
    (reservation) => reservation.id === selectedId
  );

  // Get the currently selected date range.
  const dateRange = getDateRange(
    dateFilter,
    customStartDate,
    customEndDate
  );

  // First filter reservations by showtime date.
  const dateFilteredReservations = reservations.filter((reservation) => {
    if (!dateRange) return true;

    const reservationDate = getLocalDate(reservation.showtime);

    if (dateRange.start && reservationDate < dateRange.start) {
      return false;
    }

    if (dateRange.end && reservationDate > dateRange.end) {
      return false;
    }
    if (dateFilter === "all") {
  return true;
}

    return true;
  });

  // Apply search and status filters.
  const filteredReservations = dateFilteredReservations.filter(
    (reservation) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        String(reservation.id).includes(searchText) ||
        reservation.movie.toLowerCase().includes(searchText) ||
        reservation.customer.toLowerCase().includes(searchText) ||
        (reservation.customerEmail || "")
          .toLowerCase()
          .includes(searchText);

      const matchesStatus =
        statusFilter === "all" ||
        reservation.status === statusFilter;

      return matchesSearch && matchesStatus;
    }
  );

  // Pagination is applied after search and filtering.
  const totalPages = Math.max(
    1,
    Math.ceil(filteredReservations.length / PAGE_SIZE)
  );

  const activePage = Math.min(currentPage, totalPages);
  const startIndex = (activePage - 1) * PAGE_SIZE;

  const paginatedReservations = filteredReservations.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const firstResult =
    filteredReservations.length === 0 ? 0 : startIndex + 1;

  const lastResult = Math.min(
    startIndex + PAGE_SIZE,
    filteredReservations.length
  );

  // Keep the current page valid when results change.
  useEffect(() => {
    setCurrentPage((previous) =>
      Math.min(previous, totalPages)
    );
  }, [totalPages]);

  // Display a maximum of five consecutive page numbers.
  const firstPage = Math.max(
    1,
    Math.min(activePage - 2, totalPages - 4)
  );

  const lastPage = Math.min(totalPages, firstPage + 4);

  const pageNumbers = Array.from(
    { length: lastPage - firstPage + 1 },
    (_, index) => firstPage + index
  );

  function handleRefresh() {
    setRefreshKey((previous) => previous + 1);
  }

  // Cancel an active reservation and refresh the reservation list.
  async function handleCancelReservation() {
    if (
      !selectedReservation ||
      selectedReservation.status !== "active" ||
      cancelling
    ) {
      return;
    }

    setCancelling(true);
    setCancelError("");
    setCancelSuccess("");

    try {
      await cancelReservation(selectedReservation.id);

      // Update the cancelled reservation immediately.
      setReservations((previous) =>
        previous.map((reservation) =>
          reservation.id === selectedReservation.id
            ? {
                ...reservation,
                status: "cancelled",
                seats: [],
              }
            : reservation
        )
      );

      setShowConfirmation(false);

      setCancelSuccess(
        `Reservation #${selectedReservation.id} successfully cancelled.`
      );

      handleRefresh();
    } catch (error) {
      setCancelError(
        error.message || "Failed to cancel reservation."
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="staff-reservations">
      <div className="staff-reservations-header">
        <h1>
          <CalendarClock size={28} />
          Reservations
        </h1>

        <p>
          View and monitor customer seat reservations and their current status.
        </p>
      </div>

      {/* Statistics cards */}
      <div className="staff-stat-grid">
        <div className="staff-stat-card">
          <h3>Total Reservations</h3>
          <h2>
            {loading || error ? "—" : dateFilteredReservations.length}
          </h2>
        </div>

        <div className="staff-stat-card">
          <h3>Active Reservations</h3>
          <h2>
            {loading || error
              ? "—"
              : dateFilteredReservations.filter(
                  (reservation) => reservation.status === "active"
                ).length}
          </h2>
        </div>

        <div className="staff-stat-card">
          <h3>Expired Reservations</h3>
          <h2>
            {loading || error
              ? "—"
              : dateFilteredReservations.filter(
                  (reservation) => reservation.status === "expired"
                ).length}
          </h2>
        </div>
      </div>

      {/* Date filters - first row, matching Booking Management */}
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

      {/* Search, status and manual refresh - second row */}
      <div className="staff-reservation-filters">
        <div className="staff-reservation-search">
          <Search size={20} />

          <input
            type="text"
            placeholder="Search by reservation ID, movie or customer..."
            aria-label="Search reservations"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
          <option value="converted">Converted</option>
        </select>

        <button
          className="staff-reservation-view"
          onClick={handleRefresh}
          disabled={
            loading ||
            refreshing ||
            showConfirmation ||
            cancelling
          }
        >
          <RefreshCw size={16} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Last updated information */}
      {lastUpdated && (
        <div className="staff-reservation-refresh-info">
          <span>
            Last updated: {formatDate(lastUpdated)}
          </span>
        </div>
      )}

      {/* Background refresh error */}
      {refreshError && (
        <p className="staff-reservation-refresh-warning" role="status">
          {refreshError}
        </p>
      )}

      {/* Cancellation success message */}
      {cancelSuccess && (
        <p className="counter-payment-success" role="status">
          {cancelSuccess}
        </p>
      )}

      {/* Loading and error states */}
      {loading && (
        <p className="staff-reservation-feedback" role="status">
          Loading reservations...
        </p>
      )}

      {error && !loading && (
        <div className="staff-reservation-feedback">
          <p role="alert">{error}</p>

          <button
            className="staff-reservation-view"
            onClick={handleRefresh}
          >
            Try Again
          </button>
        </div>
      )}

      {/* Reservations table and details */}
      {!loading && !error && (
        <div
          className={`staff-reservation-content ${
            selectedReservation ? "has-details" : ""
          }`}
        >
          <div className="staff-reservation-table-wrapper">
            <table className="staff-reservation-table">
              <thead>
                <tr>
                  <th>Reservation ID</th>
                  <th>Movie</th>
                  <th>Showtime</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {paginatedReservations.map((reservation) => (
                  <tr
                    key={reservation.id}
                    className={
                      selectedReservation?.id === reservation.id
                        ? "selected-reservation"
                        : ""
                    }
                  >
                    <td>#{reservation.id}</td>
                    <td>{reservation.movie}</td>

                    <td>
                      {formatDate(reservation.showtime)}
                    </td>

                    <td>{formatSeats(reservation.seats)}</td>

                    <td>
                      <span
                        className={`reservation-status ${reservation.status}`}
                      >
                        {reservation.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className="staff-reservation-view"
                        disabled={showConfirmation || cancelling}
                        onClick={() => {
                          setSelectedId(reservation.id);
                          setCancelError("");
                          setCancelSuccess("");
                        }}
                      >
                        <Eye size={16} />
                        View
                      </button>
                    </td>
                  </tr>
                ))}

                {filteredReservations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="staff-reservation-empty">
                      No reservations found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Reservation pagination */}
            <div className="staff-reservation-table-footer">
              <span>
                Showing {firstResult}–{lastResult} of{" "}
                {filteredReservations.length} results
              </span>

              {totalPages > 1 && (
                <nav
                  className="staff-reservation-pagination"
                  aria-label="Reservation pagination"
                >
                  <button
                    aria-label="Previous page"
                    disabled={
                      activePage === 1 ||
                      showConfirmation ||
                      cancelling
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
                        disabled={showConfirmation || cancelling}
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
                      disabled={showConfirmation || cancelling}
                      onClick={() => setCurrentPage(page)}
                    >
                      {page}
                    </button>
                  ))}

                  {lastPage < totalPages && (
                    <>
                      {lastPage < totalPages - 1 && (
                        <span>...</span>
                      )}

                      <button
                        disabled={showConfirmation || cancelling}
                        onClick={() => setCurrentPage(totalPages)}
                      >
                        {totalPages}
                      </button>
                    </>
                  )}

                  <button
                    aria-label="Next page"
                    disabled={
                      activePage === totalPages ||
                      showConfirmation ||
                      cancelling
                    }
                    onClick={() =>
                      setCurrentPage(activePage + 1)
                    }
                  >
                    <ChevronRight size={16} />
                  </button>
                </nav>
              )}
            </div>
          </div>

          {/* Reservation details panel */}
          {selectedReservation && (
            <aside className="staff-reservation-details">
              <div className="staff-reservation-details-header">
                <h2>Reservation Details</h2>

                <button
                  aria-label="Close reservation details"
                  disabled={showConfirmation || cancelling}
                  onClick={() => setSelectedId(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="staff-reservation-detail">
                <span>Reservation ID</span>
                <p>#{selectedReservation.id}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Status</span>
                <p>
                  <span
                    className={`reservation-status ${selectedReservation.status}`}
                  >
                    {selectedReservation.status}
                  </span>
                </p>
              </div>

              <div className="staff-reservation-detail">
                <span>Movie</span>
                <p>{selectedReservation.movie}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Theater</span>
                <p>{selectedReservation.theater}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Auditorium</span>
                <p>{selectedReservation.room}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Showtime</span>
                <p>{formatDate(selectedReservation.showtime)}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Reserved Seats</span>
                <p>{formatSeats(selectedReservation.seats)}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Customer</span>
                <p>{selectedReservation.customer}</p>
                <p>{selectedReservation.customerEmail}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Reserved At</span>
                <p>{formatDate(selectedReservation.createdAt)}</p>
              </div>

              <div className="staff-reservation-detail">
                <span>Expires At</span>
                <p>{formatDate(selectedReservation.expiresAt)}</p>
              </div>

              {selectedReservation.status === "active" && (
                <button
                  className="staff-reservation-cancel"
                  onClick={() => {
                    setCancelError("");
                    setCancelSuccess("");
                    setShowConfirmation(true);
                  }}
                  disabled={cancelling || Boolean(refreshError)}
                >
                  Cancel Reservation
                </button>
              )}
            </aside>
          )}
        </div>
      )}

      {/* Cancellation confirmation popup */}
      {showConfirmation && selectedReservation && (
        <div className="counter-payment-modal-overlay">
          <div
            className="counter-payment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-reservation-title"
          >
            <h2 id="cancel-reservation-title">
              Cancel Reservation?
            </h2>

            <p>
              Are you sure you want to cancel reservation{" "}
              <strong>#{selectedReservation.id}</strong>?
            </p>

            <p>
              The reserved seats will be released and become
              available to other customers.
            </p>

            {cancelError && (
              <p className="counter-payment-error" role="alert">
                {cancelError}
              </p>
            )}

            <div className="counter-payment-modal-actions">
              <button
                className="counter-payment-close"
                onClick={() => {
                  setShowConfirmation(false);
                  setCancelError("");
                  handleRefresh();
                }}
                disabled={cancelling}
                autoFocus
              >
                Go Back
              </button>

              <button
                className="staff-reservation-confirm-cancel"
                onClick={handleCancelReservation}
                disabled={cancelling}
              >
                {cancelling
                  ? "Cancelling..."
                  : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffReservationsPage;
