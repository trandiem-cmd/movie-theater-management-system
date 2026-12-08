import pool from "../config/database.js";

// GET /api/admin/bookings
export async function getAdminBookings(req, res) {
  try {
    const result = await pool.query(`
      WITH payment_summary AS (
        SELECT
          booking_id,
          COUNT(*) AS payment_count,
          SUM(amount) AS total_payment_amount,
          STRING_AGG(DISTINCT payment_status, ', ') AS payment_statuses,
          STRING_AGG(DISTINCT payment_method, ', ') AS payment_methods,
          MAX(paid_at) AS last_paid_at
        FROM payments
        GROUP BY booking_id
      ),
      ticket_summary AS (
        SELECT
          booking_id,
          COUNT(*) AS ticket_count
        FROM tickets
        GROUP BY booking_id
      )
      SELECT
        b.booking_id,
        b.booking_code,
        b.total_amount,

        -- Display expired unpaid counter bookings as cancelled
        CASE
          WHEN b.status = 'pending'
           AND b.payment_status = 'unpaid'
           AND b.expires_at <= clock_timestamp()
           AND EXISTS (
             SELECT 1
             FROM payments p
             WHERE p.booking_id = b.booking_id
               AND p.payment_method = 'at_counter'
               AND p.payment_status = 'pending'
           )
                   THEN 'cancelled'

          WHEN b.status IN ('pending', 'confirmed')
           AND s.end_time <= NOW()
          THEN 'showtime_over'

          ELSE b.status
        END AS booking_status,

        -- Display their payment status as failed as well
        CASE
          WHEN b.status = 'pending'
           AND b.payment_status = 'unpaid'
           AND b.expires_at <= clock_timestamp()
           AND EXISTS (
             SELECT 1
             FROM payments p
             WHERE p.booking_id = b.booking_id
               AND p.payment_method = 'at_counter'
               AND p.payment_status = 'pending'
           )
          THEN 'failed'
          ELSE b.payment_status
        END AS booking_payment_status,

        b.created_at AS booking_created_at,
        b.expires_at,

        r.customer_email,
        r.booking_method,
        r.payment_method AS reservation_payment_method,

        u.full_name AS customer_name,
        u.email AS account_email,

        s.showtime_id,
        s.start_time,
        s.end_time,
        s.status AS showtime_status,

        m.title AS movie_title,

        ro.name AS room_name,
        th.name AS theater_name,

        COALESCE(ps.payment_count, 0) AS payment_count,
        COALESCE(ps.total_payment_amount, 0) AS total_payment_amount,
        ps.payment_statuses,
        ps.payment_methods,
        ps.last_paid_at,

        COALESCE(ts.ticket_count, 0) AS ticket_count

      FROM bookings b

      JOIN reservations r
        ON r.reservation_id = b.reservation_id

      JOIN showtimes s
        ON s.showtime_id = r.showtime_id

      JOIN movies m
        ON m.movie_id = s.movie_id

      JOIN rooms ro
        ON ro.room_id = s.room_id

      JOIN theaters th
        ON th.theater_id = ro.theater_id

      LEFT JOIN users u
        ON u.user_id = r.user_id

      LEFT JOIN payment_summary ps
        ON ps.booking_id = b.booking_id

      LEFT JOIN ticket_summary ts
        ON ts.booking_id = b.booking_id

      ORDER BY b.created_at DESC, b.booking_id DESC
    `);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get admin bookings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load bookings",
    });
  }
}


// Reuse the same booking query for authorized staff and admins.
export { getAdminBookings as getBookings };
