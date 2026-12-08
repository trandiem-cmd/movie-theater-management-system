
import {
  getRevenueReport,
  getRevenueShowtimes,
  getBookingReport,
  getOccupancyReport,
} from "../services/report.service.js";

// Validate optional YYYY-MM-DD date filters.
function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getDateRange(req, res) {
  const from = req.query.from ?? null;
  const to = req.query.to ?? null;

  if (
    (from !== null && !isValidDate(from)) ||
    (to !== null && !isValidDate(to))
  ) {
    res.status(400).json({
      success: false,
      message: "Dates must use the YYYY-MM-DD format and be valid dates.",
    });

    return null;
  }

  if (from && to && from > to) {
    res.status(400).json({
      success: false,
      message: "'from' date must be before or equal to 'to' date.",
    });

    return null;
  }

  return { from, to };
}
function getRevenueLocationFilters(req, res) {
  const { theaterId, roomId, showtimeId } = req.query;

  const values = { theaterId, roomId, showtimeId };
  const filters = {};

  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === "") {
      filters[key] = null;
      continue;
    }

    if (!/^[1-9]\d*$/.test(String(value))) {
      res.status(400).json({
        success: false,
        message: `Invalid ${key}.`,
      });
      return null;
    }

    filters[key] = Number(value);
  }

  if ((filters.roomId || filters.showtimeId) && !filters.theaterId) {
    res.status(400).json({
      success: false,
      message: "Select a theater before filtering by auditorium or showtime.",
    });
    return null;
  }

  if (filters.showtimeId && !filters.roomId) {
    // A showtime can still be filtered within the selected theater.
    // The SQL query will apply both theater and showtime filters.
  }

  return filters;
}
// GET /api/admin/reports/revenue
export async function getRevenueReportController(req, res) {
  try {
    const dateRange = getDateRange(req, res);

    if (!dateRange) return;

    const filters = getRevenueLocationFilters(req, res);

    if (!filters) return;

    const report = await getRevenueReport(
      dateRange.from,
      dateRange.to,
      filters.theaterId,
      filters.roomId,
      filters.showtimeId
    );

    return res.status(200).json({
      success: true,
      data: report,
    });
  } catch (error) {
    console.error("Get revenue report error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to generate revenue report.",
    });
  }
}
export async function getRevenueShowtimesController(req, res) {
  try {
    const { theaterId, roomId } = req.query;

    if (!theaterId || !/^[1-9]\d*$/.test(String(theaterId))) {
      return res.status(400).json({
        success: false,
        message: "A valid theater is required.",
      });
    }

    if (
      roomId &&
      !/^[1-9]\d*$/.test(String(roomId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid auditorium.",
      });
    }

    const showtimes = await getRevenueShowtimes(
      Number(theaterId),
      roomId ? Number(roomId) : null
    );

    return res.status(200).json({
      success: true,
      data: showtimes,
    });
  } catch (error) {
    console.error("Get revenue showtimes error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load showtimes.",
    });
  }
}
// GET /api/admin/reports/bookings
export async function getBookingReportController(req, res) {
  const dateRange = getDateRange(req, res);

  if (!dateRange) return;

  try {
    const data = await getBookingReport(dateRange.from, dateRange.to);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Admin: Error fetching booking report:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch booking report",
    });
  }
}

// GET /api/admin/reports/occupancy
export async function getOccupancyReportController(req, res) {
  const dateRange = getDateRange(req, res);

  if (!dateRange) return;

  try {
    const data = await getOccupancyReport(dateRange.from, dateRange.to);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Admin: Error fetching occupancy report:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch occupancy report",
    });
  }
}
