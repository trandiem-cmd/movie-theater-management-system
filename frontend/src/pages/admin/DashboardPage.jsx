
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Banknote,
  CalendarDays,
  RefreshCw,
  Ticket,
  Users,
  Armchair,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import {
  getAdminRevenueReport,
  getAdminBookingReport,
  getAdminOccupancyReport,
} from "../../api.js";

import AdminSidebar from "./adminSidebar";
import "./DashboardPage.css";

const HELSINKI_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getHelsinkiDateKey(date) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const parts = HELSINKI_DATE_FORMATTER.formatToParts(parsedDate);
  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;

  return `${year}-${month}-${day}`;
}

function addDaysToDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function getPreviousMonth(offset) {
  const [year, month] = getHelsinkiDateKey(new Date())
    .split("-")
    .map(Number);

  const date = new Date(Date.UTC(year, month - 1 - offset, 1));
  const monthStart = date.toISOString().slice(0, 10);

  const nextMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  );

  const monthEnd = addDaysToDateKey(
    nextMonth.toISOString().slice(0, 10),
    -1
  );

  const label = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  return {
    value: `month-${monthStart}`,
    start: monthStart,
    end: monthEnd,
    label,
  };
}

function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [revenueData, setRevenueData] = useState([]);
  const [bookingData, setBookingData] = useState([]);
  const [occupancyData, setOccupancyData] = useState([]);

  const [dateFilter, setDateFilter] = useState("90days");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const today = getHelsinkiDateKey(new Date());
  const past90DaysStart = addDaysToDateKey(today, -89);

  const monthOptions = [
    getPreviousMonth(1),
    getPreviousMonth(2),
  ];

  function selectDateFilter(value) {
    setDateFilter(value);
  }

  const dateRange = useMemo(() => {
    if (dateFilter === "all") {
      return null;
    }

    if (dateFilter === "90days") {
      return {
        from: past90DaysStart,
        to: today,
      };
    }

    const selectedMonth = monthOptions.find(
      (month) => month.value === dateFilter
    );

    if (selectedMonth) {
      return {
        from: selectedMonth.start,
        to: selectedMonth.end,
      };
    }

    if (
      dateFilter === "custom" &&
      customStartDate &&
      customEndDate &&
      customStartDate <= customEndDate
    ) {
      return {
        from: customStartDate,
        to: customEndDate,
      };
    }

    return undefined;
  }, [
    dateFilter,
    customStartDate,
    customEndDate,
    today,
    past90DaysStart,
  ]);

  async function loadDashboardData(range = dateRange) {
    try {
      setError("");

      const [revenueResponse, bookingResponse, occupancyResponse] =
        await Promise.all([
          range
            ? getAdminRevenueReport(range.from, range.to)
            : getAdminRevenueReport(),

          range
            ? getAdminBookingReport(range.from, range.to)
            : getAdminBookingReport(),

          range
            ? getAdminOccupancyReport(range.from, range.to)
            : getAdminOccupancyReport(),
        ]);

      setRevenueData(revenueResponse.data || []);
      setBookingData(bookingResponse.data || []);
      setOccupancyData(occupancyResponse.data || []);
    } catch (err) {
      setError(err.message || "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (dateRange === undefined) return;

    loadDashboardData(dateRange);
  }, [dateRange]);

  const totalRevenue = useMemo(() => {
    return revenueData.reduce(
      (total, item) => total + Number(item.revenue || 0),
      0
    );
  }, [revenueData]);

  const totalBookings = useMemo(() => {
    return bookingData.reduce(
      (total, item) => total + Number(item.booking_count || 0),
      0
    );
  }, [bookingData]);

  const confirmedBookings = useMemo(() => {
    const confirmed = bookingData.find(
      (item) => item.status === "confirmed"
    );

    return Number(confirmed?.booking_count || 0);
  }, [bookingData]);

  const occupancySummary = useMemo(() => {
    const totalCapacity = occupancyData.reduce(
      (total, item) => total + Number(item.total_capacity || 0),
      0
    );

    const totalBooked = occupancyData.reduce(
      (total, item) => total + Number(item.booked_count || 0),
      0
    );

    const percentage =
      totalCapacity > 0 ? (totalBooked / totalCapacity) * 100 : 0;

    return {
      totalCapacity,
      totalBooked,
      percentage,
    };
  }, [occupancyData]);

  const recentShowtimes = useMemo(() => {
    return [...occupancyData]
      .sort(
        (a, b) =>
          new Date(b.start_time).getTime() -
          new Date(a.start_time).getTime()
      )
      .slice(0, 6);
  }, [occupancyData]);

  const maximumDailyRevenue = useMemo(() => {
    return Math.max(
      ...revenueData.map((item) => Number(item.revenue || 0)),
      0
    );
  }, [revenueData]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("fi-FI", {
      style: "currency",
      currency: "EUR",
    }).format(amount);
  };

  const formatDate = (date) => {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Helsinki",
    }).format(new Date(date));
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (err) {
      setError(err.message || "Could not log out.");
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    await loadDashboardData(dateRange);
  };

  return (
    <div className="admin-dashboard-page">
      <div className="admin-dashboard-layout">

        <AdminSidebar
          onLogout={handleLogout}
          isOpen={isSidebarOpen}
          onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        />

        <main className="admin-dashboard-content">
          <div className="dashboard-heading">
            <div>
              <h1>Dashboard</h1>
              <p className="dashboard-welcome">
                Welcome back, {user?.full_name || "Admin"}
              </p>
            </div>

            <button
              className="dashboard-refresh-button"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw size={17} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="dashboard-error" role="alert">
              {error}
            </div>
          )}

          {loading && revenueData.length === 0 &&
          bookingData.length === 0 &&
          occupancyData.length === 0 ? (
            <div className="dashboard-loading">
              Loading dashboard data...
            </div>
          ) : (
            <>
              <section className="dashboard-date-filter">
                <button
                  type="button"
                  className={`dashboard-date-button ${
                    dateFilter === "all" ? "active" : ""
                  }`}
                  onClick={() => selectDateFilter("all")}
                >
                  ALL
                </button>

                <button
                  type="button"
                  className={`dashboard-date-button ${
                    dateFilter === "90days" ? "active" : ""
                  }`}
                  onClick={() => selectDateFilter("90days")}
                >
                  Past 90 Days
                </button>

                {monthOptions.map((month) => (
                  <button
                    type="button"
                    key={month.value}
                    className={`dashboard-date-button ${
                      dateFilter === month.value ? "active" : ""
                    }`}
                    onClick={() => selectDateFilter(month.value)}
                  >
                    {month.label}
                  </button>
                ))}

                <button
                  type="button"
                  className={`dashboard-date-button ${
                    dateFilter === "custom" ? "active" : ""
                  }`}
                  onClick={() => selectDateFilter("custom")}
                >
                  <CalendarDays size={16} />
                  Customize date
                </button>
              </section>

              {dateFilter === "custom" && (
                <div className="dashboard-custom-date">
                  <label>
                    From
                    <input
                      type="date"
                      value={customStartDate}
                      max={customEndDate || undefined}
                      onChange={(event) =>
                        setCustomStartDate(event.target.value)
                      }
                    />
                  </label>

                  <label>
                    To
                    <input
                      type="date"
                      value={customEndDate}
                      min={customStartDate || undefined}
                      onChange={(event) =>
                        setCustomEndDate(event.target.value)
                      }
                    />
                  </label>
                </div>
              )}

              <section className="dashboard-stats">
                <article className="dashboard-stat-card">
                  <div className="dashboard-stat-icon revenue-icon">
                    <Banknote size={22} />
                  </div>
                  <div>
                    <p>Total Revenue</p>
                    <h2>{formatCurrency(totalRevenue)}</h2>
                    <span>Successful payments</span>
                  </div>
                </article>

                <article className="dashboard-stat-card">
                  <div className="dashboard-stat-icon bookings-icon">
                    <Ticket size={22} />
                  </div>
                  <div>
                    <p>Total Bookings</p>
                    <h2>{totalBookings}</h2>
                    <span>All booking statuses</span>
                  </div>
                </article>

                <article className="dashboard-stat-card">
                  <div className="dashboard-stat-icon confirmed-icon">
                    <Users size={22} />
                  </div>
                  <div>
                    <p>Confirmed Bookings</p>
                    <h2>{confirmedBookings}</h2>
                    <span>Confirmed reservations</span>
                  </div>
                </article>

                <article className="dashboard-stat-card">
                  <div className="dashboard-stat-icon occupancy-icon">
                    <Armchair size={22} />
                  </div>
                  <div>
                    <p>Overall Occupancy</p>
                    <h2>{occupancySummary.percentage.toFixed(2)}%</h2>
                    <span>
                      {occupancySummary.totalBooked} of{" "}
                      {occupancySummary.totalCapacity} seats
                    </span>
                  </div>
                </article>
              </section>

              <section className="dashboard-panel revenue-panel">
                <div className="dashboard-panel-heading">
                  <div>
                    <h2>Daily Revenue</h2>
                    <p>Revenue from successful payments</p>
                  </div>
                  <Banknote size={21} />
                </div>

                {revenueData.length === 0 ? (
                  <p className="dashboard-empty">
                    No revenue data available.
                  </p>
                ) : (
                  <div className="revenue-chart">
                    {revenueData.map((item) => {
                      const amount = Number(item.revenue || 0);
                      const barHeight =
                        maximumDailyRevenue > 0
                          ? (amount / maximumDailyRevenue) * 100
                          : 0;

                      return (
                        <div
                          className="revenue-chart-item"
                          key={item.report_date}
                        >
                          <span className="revenue-chart-amount">
                            {formatCurrency(amount)}
                          </span>

                          <div className="revenue-bar-area">
                            <div
                              className="revenue-bar"
                              style={{ height: `${barHeight}%` }}
                              title={formatCurrency(amount)}
                            />
                          </div>

                          <span className="revenue-chart-date">
                            {new Date(item.report_date).toLocaleDateString(
                              "en-GB",
                              {
                                day: "2-digit",
                                month: "short",
                                timeZone: "Europe/Helsinki",
                              }
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="dashboard-panel">
                <div className="dashboard-panel-heading">
                  <div>
                    <h2>Recent Showtimes</h2>
                    <p>Latest showtime occupancy information</p>
                  </div>
                  <CalendarDays size={21} />
                </div>

                {recentShowtimes.length === 0 ? (
                  <p className="dashboard-empty">
                    No showtime data available.
                  </p>
                ) : (
                  <div className="dashboard-table-wrapper">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Movie</th>
                          <th>Theater</th>
                          <th>Room</th>
                          <th>Date & Time</th>
                          <th>Booked</th>
                          <th>Occupancy</th>
                        </tr>
                      </thead>

                      <tbody>
                        {recentShowtimes.map((showtime) => (
                          <tr key={showtime.showtime_id}>
                            <td className="dashboard-movie-title">
                              {showtime.movie_title}
                            </td>
                            <td>{showtime.theater_name}</td>
                            <td>{showtime.room_name}</td>
                            <td>{formatDate(showtime.start_time)}</td>
                            <td>
                              {showtime.booked_count} /{" "}
                              {showtime.total_capacity}
                            </td>
                            <td>
                              <span className="occupancy-value">
                                {Number(
                                  showtime.occupancy_percentage || 0
                                ).toFixed(2)}
                                %
                              </span>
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
    </div>
  );
}

export default DashboardPage;
