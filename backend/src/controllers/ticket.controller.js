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
        a.ticket_type,
        t.created_at AS issued_at,
        m.movie_id,
        m.title AS movie_title,
        m.poster_url,
        s.showtime_id,
        s.start_time,
        s.end_time,
        th.name AS theater_name,
        r.name AS room_name,
        se.row_number AS seat_row,
        se.seat_number AS seat_number,
        ws.space_number AS wheelchair_space_number,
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
      JOIN theaters th
        ON th.theater_id = r.theater_id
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
        a.ticket_type,
        t.created_at AS issued_at,
        m.movie_id,
        m.title AS movie_title,
        m.poster_url,
        s.showtime_id,
        s.start_time,
        s.end_time,
        th.name AS theater_name,
        r.name AS room_name,
        se.row_number AS seat_row,
        se.seat_number AS seat_number,
        ws.space_number AS wheelchair_space_number,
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
      JOIN theaters th
        ON th.theater_id = r.theater_id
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


// Validate a ticket for cinema entry.

export async function validateTicket(req, res) {
  const client = await pool.connect();

  try {
    const { ticket_code } = req.body;
    const userId = req.session.user.user_id;

    if (!ticket_code || typeof ticket_code !== "string") {
      return res.status(400).json({
        success: false,
        status: "INVALID",
        message: "Please enter a ticket code",
      });
    }

    await client.query("BEGIN");

    // Find and lock the ticket to prevent simultaneous validation.
    const result = await client.query(
      `
      SELECT
        t.ticket_id,
        t.ticket_code,
        a.ticket_type,
        t.validated_at,
        b.booking_id,
        b.status AS booking_status,
        b.payment_status,
        m.title AS movie_title,
        s.start_time,
        s.end_time,
        th.name AS theater_name,
        r.name AS room_name,
        se.row_number AS seat_row,
        se.seat_number AS seat_number,
        ws.space_number AS wheelchair_space_number,
        EXISTS (
          SELECT 1
          FROM payments p
          WHERE p.booking_id = b.booking_id
            AND p.payment_status = 'success'
        ) AS payment_successful
      FROM tickets t
      JOIN bookings b
        ON b.booking_id = t.booking_id
      JOIN showtime_seat_allocations a
        ON a.allocation_id = t.allocation_id
      JOIN showtimes s
        ON s.showtime_id = a.showtime_id
      JOIN movies m
        ON m.movie_id = s.movie_id
      JOIN rooms r
        ON r.room_id = a.room_id
      JOIN theaters th
        ON th.theater_id = r.theater_id
      LEFT JOIN seats se
        ON se.seat_id = a.seat_id
      LEFT JOIN wheelchair_spaces ws
        ON ws.wheelchair_space_id = a.wheelchair_space_id
      WHERE t.ticket_code = $1
      FOR UPDATE OF t
      `,
      [ticket_code.trim()]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        status: "INVALID",
        message: "Ticket not found",
      });
    }

    const ticket = result.rows[0];

    // Check whether the ticket has already been used.
    if (ticket.validated_at) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        status: "ALREADY_USED",
        message: "This ticket has already been used",
        ticket,
      });
    }

    // Only confirmed and fully paid bookings are valid.
    if (
      ticket.booking_status !== "confirmed" ||
      ticket.payment_status !== "paid" ||
      !ticket.payment_successful
    ) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        status: "INVALID",
        message: "This ticket is not valid for entry",
      });
    }

    // Record the validation time and the staff/admin user.
    const updateResult = await client.query(
      `
      UPDATE tickets
      SET validated_at = NOW(),
          validated_by = $1
      WHERE ticket_id = $2
        AND validated_at IS NULL
      RETURNING validated_at, validated_by
      `,
      [userId, ticket.ticket_id]
    );

    if (updateResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        status: "ALREADY_USED",
        message: "This ticket has already been used",
      });
    }

    await client.query("COMMIT");

    return res.json({
      success: true,
      status: "VALID",
      message: "Ticket validated successfully",
      ticket: {
        ...ticket,
        validated_at: updateResult.rows[0].validated_at,
        validated_by: updateResult.rows[0].validated_by,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Ticket validation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to validate ticket",
    });
  } finally {
    client.release();
  }
}


// Get the number of tickets validated today.
export async function getValidatedTicketsToday(req, res) {
  try {
    const result = await pool.query(`
      SELECT COUNT(*)::integer AS total
      FROM tickets
      WHERE validated_at >= CURRENT_DATE
        AND validated_at < CURRENT_DATE + INTERVAL '1 day'
    `);

    return res.json({
      success: true,
      count: result.rows[0].total,
   });
  } catch (error) {
    return sendError(
      res,
      error,
      "Failed to get validated tickets today"
    );
  }
}

export async function getMyPendingBookings(req, res) {
  try {
    const userId = req.session.user.user_id;

    const result = await pool.query(
      `
      SELECT
        b.booking_id,
        b.booking_code,
        b.total_amount,
        b.status AS booking_status,
        b.payment_status,
        b.expires_at,

        m.movie_id,
        m.title AS movie_title,
        m.poster_url,

        s.showtime_id,
        s.start_time,
        s.end_time,

        th.name AS theater_name,
        r.name AS room_name,

        a.allocation_id,
        a.final_price,
        a.ticket_type,

        se.row_number AS seat_row,
        se.seat_number AS seat_number,
        ws.space_number AS wheelchair_space_number

      FROM bookings b

      JOIN reservations rv
        ON rv.reservation_id = b.reservation_id

      JOIN showtime_seat_allocations a
        ON a.booking_id = b.booking_id
       AND a.status = 'booked'

      JOIN showtimes s
        ON s.showtime_id = a.showtime_id

      JOIN movies m
        ON m.movie_id = s.movie_id

      JOIN rooms r
        ON r.room_id = a.room_id

      JOIN theaters th
        ON th.theater_id = r.theater_id

      LEFT JOIN seats se
        ON se.seat_id = a.seat_id

      LEFT JOIN wheelchair_spaces ws
        ON ws.wheelchair_space_id = a.wheelchair_space_id

      WHERE rv.user_id = $1
        AND b.status = 'pending'
        AND b.expires_at > NOW()
        AND EXISTS (
          SELECT 1
          FROM payments p
          WHERE p.booking_id = b.booking_id
            AND p.payment_method = 'at_counter'
            AND p.payment_status = 'pending'
        )

      ORDER BY b.created_at DESC, a.allocation_id ASC
      `,
      [userId]
    );

    // Group multiple seat allocations into one booking.
    const bookingsMap = new Map();

    for (const row of result.rows) {
      if (!bookingsMap.has(row.booking_id)) {
        bookingsMap.set(row.booking_id, {
          booking_id: row.booking_id,
          booking_code: row.booking_code,
          total_amount: row.total_amount,
          booking_status: row.booking_status,
          payment_status: row.payment_status,
          payment_method: "at_counter",
          expires_at: row.expires_at,

          movie_id: row.movie_id,
          movie_title: row.movie_title,
          poster_url: row.poster_url,

          showtime_id: row.showtime_id,
          start_time: row.start_time,
          end_time: row.end_time,

          theater_name: row.theater_name,
          room_name: row.room_name,

          seats: [],
        });
      }

      bookingsMap.get(row.booking_id).seats.push({
        allocation_id: row.allocation_id,
        final_price: row.final_price,
        seat_row: row.seat_row,
        seat_number: row.seat_number,
        wheelchair_space_number: row.wheelchair_space_number,
        ticket_type: row.ticket_type,
      });
    }

    return res.json({
      success: true,
      bookings: Array.from(bookingsMap.values()),
    });
  } catch (error) {
    return sendError(
      res,
      "Failed to get pending bookings"
    );
  }
}
