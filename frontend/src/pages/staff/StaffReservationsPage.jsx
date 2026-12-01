import { useState } from "react";
import { CalendarClock, Search, Eye, X } from "lucide-react";
import "./StaffReservationsPage.css";

// Temporary data for frontend development
const sampleReservations = [
  {
    id: 141,
    movie: "Avengers: Doomsday",
    theater: "Cinema RIO Oulu",
    room: "Auditorium 1",
    date: "2026-12-01",
    showtime: "18:00",
    seats: "Row 3, Seats 5, 6",
    customer: "Emma Wilson",
    email: "emma@example.com",
    status: "active",
    reservedAt: "11:20",
    expiresAt: "11:30",
  },
  {
    id: 142,
    movie: "Avatar: Fire and Ash",
    theater: "Cinema RIO Tampere",
    room: "Auditorium 2",
    date: "2026-12-01",
    showtime: "20:30",
    seats: "Row 5, Seats 7, 8",
    customer: "Daniel Smith",
    email: "daniel@example.com",
    status: "expired",
    reservedAt: "10:00",
    expiresAt: "10:10",
  },
  {
    id: 143,
    movie: "Wicked",
    theater: "Cinema RIO Oulu",
    room: "Auditorium 2",
    date: "2026-12-02",
    showtime: "17:00",
    seats: "Row 2, Seats 3, 4",
    customer: "Guest Customer",
    email: "guest@example.com",
    status: "cancelled",
    reservedAt: "09:15",
    expiresAt: "09:25",
  },
  {
    id: 144,
    movie: "Zootopia 2",
    theater: "Cinema RIO Tampere",
    room: "Auditorium 1",
    date: "2026-12-02",
    showtime: "15:30",
    seats: "Row 4, Seats 1, 2",
    customer: "Sarah Johnson",
    email: "sarah@example.com",
    status: "converted",
    reservedAt: "10:30",
    expiresAt: "10:40",
  },
];

function StaffReservationsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedReservation, setSelectedReservation] = useState(null);

  const filteredReservations = sampleReservations.filter((reservation) => {
    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      String(reservation.id).includes(searchText) ||
      reservation.movie.toLowerCase().includes(searchText) ||
      reservation.customer.toLowerCase().includes(searchText) ||
      reservation.email.toLowerCase().includes(searchText);

    const matchesStatus =
      statusFilter === "all" ||
      reservation.status === statusFilter;

    const matchesDate =
      !dateFilter || reservation.date === dateFilter;

    return matchesSearch && matchesStatus && matchesDate;
  });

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
          <h2>{sampleReservations.length}</h2>
        </div>

        <div className="staff-stat-card">
          <h3>Active Reservations</h3>
          <h2>
            {
              sampleReservations.filter(
                (reservation) => reservation.status === "active"
              ).length
            }
          </h2>
        </div>

        <div className="staff-stat-card">
          <h3>Expired Reservations</h3>
          <h2>
            {
              sampleReservations.filter(
                (reservation) => reservation.status === "expired"
              ).length
            }
          </h2>
        </div>
      </div>

      {/* Reservation filters */}
      <div className="staff-reservation-filters">
        <div className="staff-reservation-search">
          <Search size={20} />

          <input
            type="text"
            placeholder="Search by reservation ID, movie or customer..."
            aria-label="Search reservations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
          <option value="converted">Converted</option>
        </select>

        <input
          type="date"
          aria-label="Filter by showtime date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />
      </div>

      {/* Reservations table and details */}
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
              {filteredReservations.map((reservation) => (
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
                    {reservation.date}
                    <small>{reservation.showtime}</small>
                  </td>

                  <td>{reservation.seats}</td>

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
                      onClick={() => setSelectedReservation(reservation)}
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
        </div>

        {/* Reservation details panel */}
        {selectedReservation && (
          <aside className="staff-reservation-details">
            <div className="staff-reservation-details-header">
              <h2>Reservation Details</h2>

              <button
                aria-label="Close reservation details"
                onClick={() => setSelectedReservation(null)}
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
              <p>
                {selectedReservation.date} at{" "}
                {selectedReservation.showtime}
              </p>
            </div>

            <div className="staff-reservation-detail">
              <span>Reserved Seats</span>
              <p>{selectedReservation.seats}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Customer</span>
              <p>{selectedReservation.customer}</p>
              <p>{selectedReservation.email}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Reserved At</span>
              <p>{selectedReservation.reservedAt}</p>
            </div>

            <div className="staff-reservation-detail">
              <span>Expires At</span>
              <p>{selectedReservation.expiresAt}</p>
            </div>

            {selectedReservation.status === "active" && (
              <button
                className="staff-reservation-cancel"
                disabled
                title="Cancellation will be enabled after backend integration"
              >
                Cancel Reservation
              </button>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

export default StaffReservationsPage;