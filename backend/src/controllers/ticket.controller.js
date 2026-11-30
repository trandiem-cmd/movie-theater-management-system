import pool from "../config/database.js";

function sendError(res, error, message) {
  console.error(message, error);

  return res.status(500).json({
    success: false,
    message,
  });
}

// Get tickets for upcoming showtimes
export async function getMyTickets(req, res) {
  try {
    const userId = req.session.user.user_id;

    const result = await pool.query(
      `
      SELECT DISTINCT
        t.ticket_id,
        t.ticket_code,
        t.created_at AS issued_at,
        m.movie_id,
        m.title AS movie_title,
        m.poster_url,
        s.showtime_id,
        s.start_time,
        s.end_time,
        r.name AS room_name,
        CASE
          WHEN a.seat_id IS NOT NULL THEN
            CONCAT(se.row_number, se.seat_number)
          WHEN a.wheelchair_space_id IS NOT NULL THEN
            CONCAT('Wheelchair ', ws.space_number)
          ELSE 'Seat unavailable'
        END AS seat_label,
        b.booking_id,
        b.booking_code,
        b.status AS booking_status,
        b.payment_status
      FROM tickets t
      JOIN bookings b
        ON b.booking_id = t.booking_id
      JOIN reservations rv
        ON rv.reservation_id = b.reservation_id
      JOIN showtime_seat_allocations a
        ON a.allocation_id = t.allocation_id
       AND a.booking_id = t.booking_id
      JOIN showtimes s
        ON s.showtime_id = a.showtime_id
      JOIN movies m
        ON m.movie_id = s.movie_id
      JOIN rooms r
        ON r.room_id = a.room_id
      LEFT JOIN seats se
        ON se.seat_id = a.seat_id
      LEFT JOIN wheelchair_spaces ws
        ON ws.wheelchair_space_id = a.wheelchair_space_id
      WHERE rv.user_id = $1
        AND b.status = 'confirmed'
        AND b.payment_status = 'paid'
        AND s.start_time > NOW()
        AND EXISTS (
          SELECT 1
          FROM payments p
          WHERE p.booking_id = b.booking_id
            AND p.payment_status = 'success'
        )
      ORDER BY s.start_time ASC, t.ticket_id ASC
      `,
      [userId]
    );

    return res.json({
      success: true,
      tickets: result.rows,
    });
  } catch (error) {
    return sendError(res, error, "Failed to get my tickets");
  }
}

// Get ticket history
export async function getTicketHistory(req, res) {
  try {
    const userId = req.session.user.user_id;

    const result = await pool.query(
      `
      SELECT DISTINCT
        t.ticket_id,
        t.ticket_code,
        t.created_at AS issued_at,
        m.movie_id,
        m.title AS movie_title,
        m.poster_url,
        s.showtime_id,
        s.start_time,
        s.end_time,
        r.name AS room_name,
        CASE
          WHEN a.seat_id IS NOT NULL THEN
            CONCAT(se.row_number, se.seat_number)
          WHEN a.wheelchair_space_id IS NOT NULL THEN
            CONCAT('Wheelchair ', ws.space_number)
          ELSE 'Seat unavailable'
        END AS seat_label,
        b.booking_id,
        b.booking_code,
        b.status AS booking_status,
        b.payment_status
      FROM tickets t
      JOIN bookings b
        ON b.booking_id = t.booking_id
      JOIN reservations rv
        ON rv.reservation_id = b.reservation_id
      JOIN showtime_seat_allocations a
        ON a.allocation_id = t.allocation_id
       AND a.booking_id = t.booking_id
      JOIN showtimes s
        ON s.showtime_id = a.showtime_id
      JOIN movies m
        ON m.movie_id = s.movie_id
      JOIN rooms r
        ON r.room_id = a.room_id
      LEFT JOIN seats se
        ON se.seat_id = a.seat_id
      LEFT JOIN wheelchair_spaces ws
        ON ws.wheelchair_space_id = a.wheelchair_space_id
      WHERE rv.user_id = $1
        AND (
          s.start_time <= NOW()
          OR b.status = 'refunded'
          OR b.payment_status = 'refunded'
        )
      ORDER BY s.start_time DESC, t.ticket_id DESC
      `,
      [userId]
    );

    return res.json({
      success: true,
      tickets: result.rows,
    });
  } catch (error) {
    return sendError(res, error, "Failed to get ticket history");
  }
}

// Get loyalty progress
export async function getLoyaltyProgress(req, res) {
  try {
    const userId = req.session.user.user_id;

    const result = await pool.query(
      `
      SELECT COUNT(DISTINCT t.ticket_id)::integer AS total_tickets
      FROM tickets t
      JOIN bookings b
        ON b.booking_id = t.booking_id
      JOIN reservations rv
        ON rv.reservation_id = b.reservation_id
      WHERE rv.user_id = $1
        AND b.status = 'confirmed'
        AND b.payment_status = 'paid'
        AND EXISTS (
          SELECT 1
          FROM payments p
          WHERE p.booking_id = b.booking_id
            AND p.payment_status = 'success'
        )
      `,
      [userId]
    );

    const totalTickets = result.rows[0].total_tickets;
    const ticketsInCurrentCycle = totalTickets % 10;
    const ticketsUntilReward = 10 - ticketsInCurrentCycle;
    const nextMilestone =
      (Math.floor(totalTickets / 10) + 1) * 10;

    return res.json({
      success: true,
      loyalty: {
        totalTickets,
        ticketsInCurrentCycle,
        ticketsUntilReward,
        nextMilestone,
        progressPercentage: ticketsInCurrentCycle * 10,
        discountPercentage: 50,
      },
    });
  } catch (error) {
    return sendError(res, error, "Failed to get loyalty progress");
  }
}
