
import {
  getRevenueReport,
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

// GET /api/admin/reports/revenue
export async function getRevenueReportController(req, res) {
  const dateRange = getDateRange(req, res);

  if (!dateRange) return;

  try {
    const data = await getRevenueReport(dateRange.from, dateRange.to);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Admin: Error fetching revenue report:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch revenue report",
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
