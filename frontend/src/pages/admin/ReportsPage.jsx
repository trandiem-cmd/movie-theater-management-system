
import { useEffect, useState } from "react";
import {
  getAdminRevenueReport,
  getAdminBookingReport,
  getAdminOccupancyReport,
  getTheaters,
  getTheaterRooms,
  getAdminRevenueShowtimes,
} from "../../api.js";
import { ChartColumn } from "lucide-react";
import AdminSidebar from "./adminSidebar.jsx";
import "./ReportsPage.css";

function ReportsPage() {
  const [revenue, setRevenue] = useState([]);
  const [filteredRevenue, setFilteredRevenue] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [occupancy, setOccupancy] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [occupancyPage, setOccupancyPage] = useState(1);
  const occupancyPerPage = 5;

  const [revenueFrom, setRevenueFrom] = useState("");
  const [revenueTo, setRevenueTo] = useState("");
  const [revenueReportLoading, setRevenueReportLoading] = useState(false);
  const [revenueReportMessage, setRevenueReportMessage] = useState("");
  const [hasGeneratedRevenueReport, setHasGeneratedRevenueReport] =
    useState(false);
const [theaters, setTheaters] = useState([]);
const [auditoriums, setAuditoriums] = useState([]);
const [availableShowtimes, setAvailableShowtimes] = useState([]);

const [selectedTheater, setSelectedTheater] = useState("");
const [selectedAuditorium, setSelectedAuditorium] = useState("");
const [selectedShowtime, setSelectedShowtime] = useState("");

const [filterLoading, setFilterLoading] = useState(false);

useEffect(() => {
  async function loadTheaters() {
    try {
      const result = await getTheaters();
      setTheaters(result.data || []);
    } catch (err) {
      setError(err.message || "Failed to load theaters.");
    }
  }

  loadTheaters();
}, []);
  async function loadReports() {
    try {
      setLoading(true);
      setError("");

      const [revenueResult, bookingResult, occupancyResult] =
        await Promise.all([
          getAdminRevenueReport(),
          getAdminBookingReport(),
          getAdminOccupancyReport(),
        ]);

      // Overall revenue, used by the summary card
      setRevenue(revenueResult.data || []);

      setBookings(bookingResult.data || []);
      setOccupancy(occupancyResult.data || []);
    } catch (err) {
      setError(err.message || "Failed to load reports.");
    } finally {
      setLoading(false);
    }
  }
async function handleTheaterChange(theaterId) {
  setSelectedTheater(theaterId);
  setSelectedAuditorium("");
  setSelectedShowtime("");

  setAuditoriums([]);
  setAvailableShowtimes([]);

  setHasGeneratedRevenueReport(false);
  setRevenueReportMessage("");

  if (!theaterId) return;

  try {
    setFilterLoading(true);

    const result = await getTheaterRooms(theaterId);
    setAuditoriums(result.data || []);

    const showtimeResult = await getAdminRevenueShowtimes(theaterId);
    setAvailableShowtimes(showtimeResult.data || []);
  } catch (err) {
    setError(err.message || "Failed to load theater filters.");
  } finally {
    setFilterLoading(false);
  }
}

async function handleAuditoriumChange(roomId) {
  setSelectedAuditorium(roomId);
  setSelectedShowtime("");
  setAvailableShowtimes([]);

  setHasGeneratedRevenueReport(false);
  setRevenueReportMessage("");

  if (!selectedTheater) return;

  try {
    setFilterLoading(true);

    const result = await getAdminRevenueShowtimes(
      selectedTheater,
      roomId
    );

    setAvailableShowtimes(result.data || []);
  } catch (err) {
    setError(err.message || "Failed to load showtimes.");
  } finally {
    setFilterLoading(false);
  }
}
  async function handleCreateRevenueReport() {
    if (!revenueFrom || !revenueTo) {
      setError("Please select both a start date and an end date.");
      setRevenueReportMessage("");
      return;
    }

    if (revenueFrom > revenueTo) {
      setError("The start date must be before or equal to the end date.");
      setRevenueReportMessage("");
      return;
    }

    try {
      setRevenueReportLoading(true);
      setError("");
      setRevenueReportMessage("");

      const result = await getAdminRevenueReport(
  revenueFrom,
  revenueTo,
  selectedTheater,
  selectedAuditorium,
  selectedShowtime
);
      // Update only the selected-period report
      setFilteredRevenue(result.data || []);
      setHasGeneratedRevenueReport(true);

setRevenueReportMessage(
  `Revenue report generated for ${revenueFrom} to ${revenueTo}.`
);
    } catch (err) {
      setError(err.message || "Failed to create revenue report.");
    } finally {
      setRevenueReportLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("fi-FI", {
      style: "currency",
      currency: "EUR",
    }).format(Number(amount || 0));

  // Overall revenue: does not change when a date-filtered report is created
  const totalRevenue = revenue.reduce(
    (sum, item) => sum + Number(item.revenue || 0),
    0
  );

  // Revenue for the selected date period only
  const selectedPeriodRevenue = filteredRevenue.reduce(
    (sum, item) => sum + Number(item.revenue || 0),
    0
  );

  const totalBookings = bookings.reduce(
    (sum, item) => sum + Number(item.booking_count || 0),
    0
  );

  const totalCapacity = occupancy.reduce(
    (sum, item) => sum + Number(item.total_capacity || 0),
    0
  );

  const totalBooked = occupancy.reduce(
    (sum, item) => sum + Number(item.booked_count || 0),
    0
  );

  const overallOccupancy =
    totalCapacity > 0
      ? (totalBooked / totalCapacity) * 100
      : 0;

  const totalOccupancyPages = Math.max(
    1,
    Math.ceil(occupancy.length / occupancyPerPage)
  );

  const occupancyStartIndex =
    (occupancyPage - 1) * occupancyPerPage;

  const currentOccupancy = occupancy.slice(
    occupancyStartIndex,
    occupancyStartIndex + occupancyPerPage
  );


  return (
    <div className="admin-page">
      <div className="page-container">
        

        <div className="admin-layout">
          <AdminSidebar />

          <main className="admin-main reports-main">
               <div className="reports-page-heading">
              <div className="reports-heading-left">
                <div className="reports-heading-title">
                  <ChartColumn size={38} />
                  <h1>Operational Reports</h1>
                </div>

                <p>
                  Review revenue, bookings, and seat occupancy.
                </p>
              </div>

              <button
                type="button"
                className="reports-refresh-button"
                onClick={loadReports}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "Refresh Reports"}
              </button>
            </div>
            {error && (
              <p className="empty-message admin-feedback error" role="alert">
                {error}
              </p>
            )}

            {revenueReportMessage && (
              <p className="empty-message admin-feedback success" role="status">
                {revenueReportMessage}
              </p>
            )}

            {loading ? (
              <p className="empty-message">Loading reports...</p>
            ) : (
              <>
                {/* Summary cards */}
                <section className="reports-summary">
                  <div className="report-summary-card">
                    <span>Total Revenue</span>
                    <strong>{formatCurrency(totalRevenue)}</strong>
                  </div>

                  <div className="report-summary-card">
                    <span>Total Bookings</span>
                    <strong>{totalBookings}</strong>
                  </div>

                  <div className="report-summary-card">
                    <span>Overall Seat Occupancy</span>
                    <strong>{overallOccupancy.toFixed(2)}%</strong>
                  </div>
                </section>

                {/* Revenue report */}
                <section className="reports-section">
                  <h2>Revenue Report</h2>

                  <div className="revenue-report-filters">
                    <div className="revenue-date-field">
                      <label htmlFor="revenue-from">Start Date</label>
                      <input
                        id="revenue-from"
                        type="date"
                        value={revenueFrom}
                        max={revenueTo || undefined}
                        onChange={(event) => {
                          setRevenueFrom(event.target.value);
                          setRevenueReportMessage("");
                          setHasGeneratedRevenueReport(false);
                        }}
                      />
                    </div>

                    <div className="revenue-date-field">
                      <label htmlFor="revenue-to">End Date</label>
                      <input
                        id="revenue-to"
                        type="date"
                        value={revenueTo}
                        min={revenueFrom || undefined}
                        onChange={(event) => {
                          setRevenueTo(event.target.value);
                          setRevenueReportMessage("");
                          setHasGeneratedRevenueReport(false);
                        }}
                      />
                    </div>
                    <div className="revenue-date-field">
                      <label htmlFor="revenue-theater">Cinema Theater</label>

                      <select
                        id="revenue-theater"
                        value={selectedTheater}
                        onChange={(event) => handleTheaterChange(event.target.value)}
                        disabled={filterLoading}
                      >
                        <option value="">All Theaters</option>

                        {theaters.map((theater) => (
                          <option
                            key={theater.theater_id}
                            value={theater.theater_id}
                          >
                            {theater.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="revenue-date-field">
                      <label htmlFor="revenue-auditorium">Auditorium</label>

                      <select
                        id="revenue-auditorium"
                        value={selectedAuditorium}
                        onChange={(event) =>
                          handleAuditoriumChange(event.target.value)
                        }
                        disabled={!selectedTheater || filterLoading}
                      >
                        <option value="">All Auditoriums</option>

                        {auditoriums.map((room) => (
                          <option key={room.room_id} value={room.room_id}>
                            {room.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="revenue-date-field">
                      <label htmlFor="revenue-showtime">Showtime</label>

                      <select
                        id="revenue-showtime"
                        value={selectedShowtime}
                        onChange={(event) => {
                          setSelectedShowtime(event.target.value);
                          setHasGeneratedRevenueReport(false);
                          setRevenueReportMessage("");
                        }}
                        disabled={!selectedTheater || filterLoading}
                      >
                        <option value="">All Showtimes</option>

                        {availableShowtimes.map((showtime) => (
                          <option
                            key={showtime.showtime_id}
                            value={showtime.showtime_id}
                          >
                            {showtime.movie_title} -{" "}
                            {new Date(showtime.start_time).toLocaleString("fi-FI", {
                              timeZone: "Europe/Helsinki",
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      className="create-revenue-report-button"
                      onClick={handleCreateRevenueReport}
                      disabled={revenueReportLoading}
                    >
                      {revenueReportLoading
                        ? "Creating..."
                        : "Create Report"}
                    </button>
                  </div>

                  {revenueReportMessage && (
                    <div className="revenue-period-total">
                      <span>Total Revenue for Selected Period</span>
                      <strong>
                        {formatCurrency(selectedPeriodRevenue)}
                      </strong>
                    </div>
                  )}

                  {!hasGeneratedRevenueReport ? (
                    <p className="reports-empty-message">
                      Select a start date and end date, then click Create
                      Report to view revenue for that period.
                    </p>
                  ) : filteredRevenue.length === 0 ? (
                    <p className="reports-empty-message">
                      No revenue data available for the selected period.
                    </p>
                  ) : (
                    <div className="reports-table-wrapper">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Successful Transactions</th>
                            <th>Revenue</th>
                          </tr>
                        </thead>

                        <tbody>
                          {filteredRevenue.map((item) => (
                            <tr key={item.report_date}>
                              <td>
                                {new Date(item.report_date).toLocaleDateString(
                                  "fi-FI",
                                  { timeZone: "Europe/Helsinki" }
                                )}
                              </td>
                              <td>{item.transaction_count}</td>
                              <td>{formatCurrency(item.revenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Booking report */}
                <section className="reports-section">
                  <h2>Booking Report</h2>

                  {bookings.length === 0 ? (
                    <p className="reports-empty-message">
                      No booking data available.
                    </p>
                  ) : (
                    <div className="reports-table-wrapper">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Booking Status</th>
                            <th>Number of Bookings</th>
                          </tr>
                        </thead>

                        <tbody>
                          {bookings.map((item) => (
                            <tr key={item.status}>
                              <td>{item.status}</td>
                              <td>{item.booking_count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Seat occupancy report */}
                <section className="reports-section">
                  <h2>Seat Occupancy Report</h2>

                  {occupancy.length === 0 ? (
                    <p className="reports-empty-message">
                      No occupancy data available.
                    </p>
                  ) : (
                    <div className="reports-table-wrapper">
                      <table className="reports-table">
                        <thead>
                          <tr>
                            <th>Movie</th>
                            <th>Theater</th>
                            <th>Showtime</th>
                            <th>Booked Seats</th>
                            <th>Capacity</th>
                            <th>Occupancy</th>
                          </tr>
                        </thead>

                        <tbody>
                          {currentOccupancy.map((item) => (
                            <tr key={item.showtime_id}>
                              <td>{item.movie_title}</td>
                              <td>{item.theater_name}</td>
                              <td>
                                {new Date(item.start_time).toLocaleString(
                                  "fi-FI",
                                  { timeZone: "Europe/Helsinki" }
                                )}
                              </td>
                              <td>{item.booked_count}</td>
                              <td>{item.total_capacity}</td>
                              <td>
                                {Number(
                                  item.occupancy_percentage || 0
                                ).toFixed(2)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {occupancy.length > 0 && (
                    <div className="reports-pagination">
                      <button
                        onClick={() =>
                          setOccupancyPage((page) =>
                            Math.max(page - 1, 1)
                          )
                        }
                        disabled={occupancyPage === 1}
                      >
                        Previous
                      </button>

                      <span>
                        Page {occupancyPage} of {totalOccupancyPages}
                      </span>

                      <button
                        onClick={() =>
                          setOccupancyPage((page) =>
                            Math.min(page + 1, totalOccupancyPages)
                          )
                        }
                        disabled={
                          occupancyPage === totalOccupancyPages
                        }
                      >
                        Next
                      </button>
                    </div>
                  )}
                </section>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );

}

export default ReportsPage;
