import pool from "../config/database.js";

// GET /api/admin/reports/revenue
// Revenue is based on successful payment records, not booking totals.
export async function getRevenueReport(
  from,
  to,
  theaterId = null,
  roomId = null,
  showtimeId = null
) {
  const result = await pool.query(
    `
    SELECT
      DATE(p.paid_at) AS report_date,
      COUNT(*)::INTEGER AS transaction_count,
      COALESCE(SUM(p.amount), 0)::NUMERIC(12, 2) AS revenue
    FROM payments p
    JOIN bookings b
      ON b.booking_id = p.booking_id
    JOIN reservations r
      ON r.reservation_id = b.reservation_id
    JOIN showtimes s
      ON s.showtime_id = r.showtime_id
    JOIN rooms ro
      ON ro.room_id = s.room_id
    JOIN theaters th
      ON th.theater_id = ro.theater_id
    WHERE p.payment_status = 'success'
      AND p.paid_at IS NOT NULL
      AND ($1::DATE IS NULL OR p.paid_at >= $1::DATE)
      AND ($2::DATE IS NULL OR p.paid_at < ($2::DATE + INTERVAL '1 day'))
      AND ($3::BIGINT IS NULL OR th.theater_id = $3)
      AND ($4::BIGINT IS NULL OR ro.room_id = $4)
      AND ($5::BIGINT IS NULL OR s.showtime_id = $5)
    GROUP BY DATE(p.paid_at)
    ORDER BY report_date ASC
    `,
    [from, to, theaterId, roomId, showtimeId]
  );

  return result.rows;
}
export async function getRevenueShowtimes(theaterId, roomId = null) {
  const result = await pool.query(
    `
    SELECT
      s.showtime_id,
      s.start_time,
      s.end_time,
      m.title AS movie_title,
      ro.name AS room_name
    FROM showtimes s
    JOIN rooms ro
      ON ro.room_id = s.room_id
    JOIN movies m
      ON m.movie_id = s.movie_id
    WHERE ro.theater_id = $1
      AND ($2::BIGINT IS NULL OR ro.room_id = $2)
    ORDER BY s.start_time ASC
    `,
    [theaterId, roomId]
  );

  return result.rows;
}

// GET /api/admin/reports/bookings
// Returns booking counts grouped by booking status.
export async function getBookingReport(from, to) {
  const result = await pool.query(
    `SELECT
       b.status,
       COUNT(*)::INTEGER AS booking_count,
       COALESCE(
         SUM(b.total_amount) FILTER (WHERE b.payment_status = 'paid'),
         0
       )::NUMERIC(12, 2) AS paid_booking_amount
     FROM bookings b
     WHERE ($1::DATE IS NULL OR b.created_at >= $1::DATE)
       AND ($2::DATE IS NULL OR b.created_at < ($2::DATE + INTERVAL '1 day'))
     GROUP BY b.status
     ORDER BY b.status ASC`,
    [from, to]
  );

  return result.rows;
}

// GET /api/admin/reports/occupancy
// Occupancy includes active regular seats and active wheelchair spaces.
export async function getOccupancyReport(from, to) {
  const result = await pool.query(
    `SELECT
       st.showtime_id,
       st.start_time,
       st.status AS showtime_status,
       m.title AS movie_title,
       r.room_id,
       r.name AS room_name,
       t.name AS theater_name,

       inventory.total_capacity,

       COUNT(DISTINCT a.allocation_id)::INTEGER AS booked_count,

       CASE
         WHEN inventory.total_capacity = 0 THEN 0
         ELSE ROUND(
           COUNT(DISTINCT a.allocation_id)::NUMERIC
           * 100
           / inventory.total_capacity,
           2
         )
       END AS occupancy_percentage

     FROM showtimes st

     JOIN movies m
       ON m.movie_id = st.movie_id

     JOIN rooms r
       ON r.room_id = st.room_id

     JOIN theaters t
       ON t.theater_id = r.theater_id

     CROSS JOIN LATERAL (
       SELECT
         (
           SELECT COUNT(*)
           FROM seats s
           WHERE s.room_id = r.room_id
             AND s.status = 'active'
         )
         +
         (
           SELECT COUNT(*)
           FROM wheelchair_spaces ws
           WHERE ws.room_id = r.room_id
             AND ws.status = 'active'
         ) AS total_capacity
     ) inventory

    LEFT JOIN showtime_seat_allocations a
    ON a.showtime_id = st.showtime_id
    AND a.status = 'booked'
    AND (
        (
        a.seat_id IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM seats s
            WHERE s.seat_id = a.seat_id
            AND s.status = 'active'
        )
        )
        OR
        (
        a.wheelchair_space_id IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM wheelchair_spaces ws
            WHERE ws.wheelchair_space_id = a.wheelchair_space_id
            AND ws.status = 'active'
        )
        )
    )

     WHERE st.status <> 'cancelled'
       AND ($1::DATE IS NULL OR st.start_time >= $1::DATE)
       AND ($2::DATE IS NULL OR st.start_time < ($2::DATE + INTERVAL '1 day'))

     GROUP BY
       st.showtime_id,
       st.start_time,
       st.status,
       m.title,
       r.room_id,
       r.name,
       t.name,
       inventory.total_capacity

     ORDER BY st.start_time DESC`,
    [from, to]
  );

  return result.rows;
}
