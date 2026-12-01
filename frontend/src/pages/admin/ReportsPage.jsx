
import { useEffect, useState } from "react";
import {
  getAdminRevenueReport,
  getAdminBookingReport,
  getAdminOccupancyReport,
} from "../../api.js";

import AdminSidebar from "./adminSidebar.jsx";
import "./ReportsPage.css";

function ReportsPage() {
  const [revenue, setRevenue] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [occupancy, setOccupancy] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

      setRevenue(revenueResult.data || []);
      setBookings(bookingResult.data || []);
      setOccupancy(occupancyResult.data || []);
    } catch (err) {
      setError(err.message || "Failed to load reports.");
    } finally {
      setLoading(false);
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

  const totalRevenue = revenue.reduce(
    (sum, item) => sum + Number(item.total_revenue || 0),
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

  return (
    <div className="admin-reports-layout">
      <AdminSidebar />

      <main className="admin-reports-content">
        <div className="reports-heading">
          <div>
            <h1>Operational Reports</h1>
            <p>Review revenue, bookings, and seat occupancy.</p>
          </div>

          <button onClick={loadReports} disabled={loading}>
            Refresh reports
          </button>
        </div>

        {error && <p className="reports-error">{error}</p>}

        {loading ? (
          <p>Loading reports...</p>
        ) : (
          <>
            <section className="reports-summary">
              <article className="report-summary-card">
                <h3>Total Revenue</h3>
                <p>{formatCurrency(totalRevenue)}</p>
              </article>

              <article className="report-summary-card">
                <h3>Total Bookings</h3>
                <p>{totalBookings}</p>
              </article>

              <article className="report-summary-card">
                <h3>Overall Seat Occupancy</h3>
                <p>{overallOccupancy.toFixed(2)}%</p>
              </article>
            </section>

            <section className="report-panel">
              <h2>Revenue Report</h2>

              {revenue.length === 0 ? (
                <p>No revenue data available.</p>
              ) : (
                <div className="report-table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Successful Transactions</th>
                        <th>Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {revenue.map((item, index) => (
                        <tr key={item.report_date || index}>
                          <td>
                            {new Date(item.report_date).toLocaleDateString(
                              "fi-FI",
                              { timeZone: "Europe/Helsinki" }
                            )}
                          </td>
                          <td>{item.transaction_count}</td>
                          <td>{formatCurrency(item.total_revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="report-panel">
              <h2>Booking Report</h2>

              {bookings.length === 0 ? (
                <p>No booking data available.</p>
              ) : (
                <div className="report-table-wrapper">
                  <table>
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

            <section className="report-panel">
              <h2>Seat Occupancy Report</h2>

              {occupancy.length === 0 ? (
                <p>No occupancy data available.</p>
              ) : (
                <div className="report-table-wrapper">
                  <table>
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
                      {occupancy.map((item) => (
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
                            {Number(item.occupancy_percentage || 0).toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default ReportsPage;
