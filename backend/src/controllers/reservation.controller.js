import pool from "../config/database.js";
import { validateCreateReservation } from "../validators/reservation.validator.js";

const isValidId = (value) =>
  Number.isSafeInteger(value) && value > 0;

// Helper function for error responses
function sendError(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

// Check reservation ownership for registered customers and guests.
function ownsReservation(req, reservation) {
  const sessionUserId = req.session?.user?.user_id;

  if (reservation.user_id != null) {
    return (
      sessionUserId != null &&
      Number(reservation.user_id) === Number(sessionUserId)
    );
  }

  return (
    sessionUserId == null &&
    (req.session?.guestReservationIds ?? []).includes(
      reservation.reservation_id
    )
  );
}
// Allow authorized staff and admins to manage reservations.
  function canManageReservation(req, reservation) {
    const role = req.session?.user?.role;

    return (
      role === "staff" ||
      role === "admin" ||
      ownsReservation(req, reservation)
    );
}

// POST /api/reservations
export async function createReservation(req, res) {
  const validation = validateCreateReservation(req.body);

  if (validation.error) {
    return sendError(res, 400, validation.error);
  }

  const { showtimeId, seatIds, wheelchairSpaceIds, totalSelected } = validation.value;

  // Check whether this is a staff-created counter reservation.
const isStaffCounterReservation = req.isStaffCounterReservation === true;

  // Get customer information.
  const user = req.session?.user;
  const userId = isStaffCounterReservation
    ? null
    : user?.user_id ?? null;

  const customerEmail = isStaffCounterReservation
    ? validation.value.customerEmail
    : user
      ? user.email.trim().toLowerCase()
    : validation.value.customerEmail;

  // Validate customer email.
  if (!customerEmail) {
    return sendError(res, 400, "A valid customer email is required");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the showtime so simultaneous reservation requests
    // for this screening are processed safely.
    const showtimeResult = await client.query(
      `SELECT showtime_id, room_id, status, start_time
       FROM showtimes
       WHERE showtime_id = $1
       FOR UPDATE`,
      [showtimeId]
    );

    if (showtimeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Showtime not found");
    }

    const showtime = showtimeResult.rows[0];

    if (
      showtime.status !== "scheduled" ||
      new Date(showtime.start_time) <= new Date()
    ) {
      await client.query("ROLLBACK");
      return sendError(
        res,
        400,
        "This showtime is no longer available"
      );
    }

    // Mark expired reservations.
    await client.query(
      `UPDATE reservations
       SET status = 'expired'
       WHERE showtime_id = $1
         AND status = 'active'
         AND expires_at <= NOW()`,
      [showtimeId]
    );

    // Release seats belonging to expired or cancelled reservations.
    await client.query(
      `UPDATE showtime_seat_allocations
       SET status = 'released',
           reservation_id = NULL,
           booking_id = NULL,
           expires_at = NULL
       WHERE showtime_id = $1
         AND status = 'held'
         AND (
           expires_at <= NOW()
           OR reservation_id IN (
             SELECT reservation_id
             FROM reservations
             WHERE status IN ('expired', 'cancelled')
           )
         )`,
      [showtimeId]
    );

    // Check regular seats belong to this room and are active.
    if (seatIds.length > 0) {
      const seatsResult = await client.query(
        `SELECT seat_id, status
         FROM seats
         WHERE room_id = $1
           AND seat_id = ANY($2::int[])
         ORDER BY seat_id
         FOR UPDATE`,
        [showtime.room_id, seatIds]
      );

      if (seatsResult.rows.length !== seatIds.length) {
        await client.query("ROLLBACK");
        return sendError(
          res,
          400,
          "One or more selected seats do not belong to this showtime"
        );
      }

      if (
        seatsResult.rows.some(
          (seat) => seat.status !== "active"
        )
      ) {
        await client.query("ROLLBACK");
        return sendError(
          res,
          400,
          "One or more selected seats are unavailable"
        );
      }
    }

    // Check wheelchair spaces belong to this room and are active.
    if (wheelchairSpaceIds.length > 0) {
      const spacesResult = await client.query(
        `SELECT wheelchair_space_id, status
         FROM wheelchair_spaces
         WHERE room_id = $1
           AND wheelchair_space_id = ANY($2::int[])
         ORDER BY wheelchair_space_id
         FOR UPDATE`,
        [showtime.room_id, wheelchairSpaceIds]
      );

      if (spacesResult.rows.length !== wheelchairSpaceIds.length) {
        await client.query("ROLLBACK");
        return sendError(
          res,
          400,
          "One or more selected wheelchair spaces do not belong to this showtime"
        );
      }

      if (
        spacesResult.rows.some(
          (space) => space.status !== "active"
        )
      ) {
        await client.query("ROLLBACK");
        return sendError(
          res,
          400,
          "One or more wheelchair spaces are unavailable"
        );
      }
    }

    // Check whether selected seats are already held or booked
    const conflictResult = await client.query(
      `SELECT seat_id, wheelchair_space_id, status
       FROM showtime_seat_allocations
       WHERE showtime_id = $1
         AND (seat_id = ANY($2::int[]) OR wheelchair_space_id = ANY($3::int[]))
         AND status IN ('held', 'booked')
       FOR UPDATE`,
      [showtimeId, seatIds, wheelchairSpaceIds]
    );

    // Reject reservation if any selected seat is unavailable
    if (conflictResult.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "One or more selected seats are no longer available",
        unavailableSeatIds: conflictResult.rows
          .filter((seat) => seat.seat_id != null)
          .map((seat) => seat.seat_id),
        unavailableWheelchairSpaceIds: conflictResult.rows
          .filter((seat) => seat.wheelchair_space_id != null)
          .map((seat) => seat.wheelchair_space_id),
      });
    }

    // Create the temporary reservation.
    const reservationResult = await client.query(
      `INSERT INTO reservations (
        user_id,
        showtime_id,
        customer_email,
        booking_method,
        status,
        expires_at
      ) VALUES ($1, $2, $3, $4, 'active', NOW() + INTERVAL '10 minutes')
      RETURNING reservation_id, user_id, showtime_id, customer_email, status, expires_at`,
      [
        userId,
        showtimeId,
        customerEmail,
        isStaffCounterReservation ? "counter" : "online",
      ]
    );

    const reservation = reservationResult.rows[0];

    // Hold selected regular seats.
    for (const seatId of seatIds) {
      const allocationResult = await client.query(
        `INSERT INTO showtime_seat_allocations (
           showtime_id,
           room_id,
           seat_id,
           reservation_id,
           status,
           expires_at
         )
         VALUES ($1, $2, $3, $4, 'held', $5)
         ON CONFLICT (showtime_id, seat_id)
         WHERE seat_id IS NOT NULL      
          AND status IN ('held', 'booked')
         DO UPDATE SET
           reservation_id = EXCLUDED.reservation_id,
           status = 'held',
           expires_at = EXCLUDED.expires_at,
           booking_id = NULL,
           base_price = NULL,
           final_price = NULL,
           applied_policies = '[]'::jsonb
         WHERE showtime_seat_allocations.status = 'released'
         RETURNING allocation_id`,
        [
          showtimeId,
          showtime.room_id,
          seatId,
          reservation.reservation_id,
          reservation.expires_at,
        ]
      );

      if (allocationResult.rows.length === 0) {
        throw new Error("SEAT_ALREADY_RESERVED");
      }
    }

    // Hold selected wheelchair spaces.
    for (const spaceId of wheelchairSpaceIds) {
      const allocationResult = await client.query(
        `INSERT INTO showtime_seat_allocations (
           showtime_id,
           room_id,
           wheelchair_space_id,
           reservation_id,
           status,
           expires_at
         )
         VALUES ($1, $2, $3, $4, 'held', $5)
         ON CONFLICT (showtime_id, wheelchair_space_id)
         WHERE wheelchair_space_id IS NOT NULL
          AND status IN ('held', 'booked')
         DO UPDATE SET
           reservation_id = EXCLUDED.reservation_id,
           status = 'held',
           expires_at = EXCLUDED.expires_at,
           booking_id = NULL,
           base_price = NULL,
           final_price = NULL,
           applied_policies = '[]'::jsonb
         WHERE showtime_seat_allocations.status = 'released'
         RETURNING allocation_id`,
        [
          showtimeId,
          showtime.room_id,
          spaceId,
          reservation.reservation_id,
          reservation.expires_at,
        ]
      );

      if (allocationResult.rows.length === 0) {
        throw new Error("SEAT_ALREADY_RESERVED");
      }
    }

    await client.query("COMMIT");

    // Associate guest reservations with the current session.
    if (userId == null) {
      req.session.guestReservationIds = [
        ...(req.session.guestReservationIds ?? []),
        reservation.reservation_id,
      ];
    }

    return res.status(201).json({
      success: true,
      message: "Seats reserved successfully",
      data: {
        id: reservation.reservation_id,
        userId,
        reservationId: reservation.reservation_id,
        showtimeId: reservation.showtime_id,
        customerEmail: reservation.customer_email,
        status: reservation.status,
        expiresAt: reservation.expires_at,
        reservedSeatCount: totalSelected,
        seatIds,
        wheelchairSpaceIds,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Error creating reservation:", error);

    // A seat may have been reserved by another customer.
    if (error.message === "SEAT_ALREADY_RESERVED") {
      return sendError(
        res,
        409,
        "One or more selected seats have just been reserved. Please refresh the seat map."
      );
    }

    // Handle database unique-constraint conflicts.
    if (error.code === "23505") {
      return sendError(
        res,
        409,
        "One or more selected seats have just been reserved. Please refresh the seat map."
      );
    }

    return sendError(
      res,
      500,
      "Failed to create reservation"
    );
  } finally {
    client.release();
  }
}


// POST /api/reservations/staff
// Create a reservation for a customer at the cinema counter.
export async function createStaffReservation(req, res) {
  req.isStaffCounterReservation = true;
  return createReservation(req, res);
}

// PUT /api/reservations/:id
// Updates the seats held by an existing active reservation.
export async function updateReservation(req, res) {
  const reservationId = Number(req.params.id);

  const {
    showtimeId,
    customerEmail,
    seatIds = [],
    wheelchairSpaceIds = [],
  } = req.body || {};

  if (!isValidId(reservationId) || !isValidId(showtimeId)) {
    return sendError(res, 400, "Invalid reservation or showtime ID");
  }

  if (
    typeof customerEmail !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())
  ) {
    return sendError(res, 400, "A valid customer email is required");
  }

  if (
    !Array.isArray(seatIds) ||
    !Array.isArray(wheelchairSpaceIds) ||
    seatIds.some((id) => !isValidId(id)) ||
    wheelchairSpaceIds.some((id) => !isValidId(id))
  ) {
    return sendError(res, 400, "Invalid seat selection");
  }

  if (
    new Set(seatIds).size !== seatIds.length ||
    new Set(wheelchairSpaceIds).size !== wheelchairSpaceIds.length
  ) {
    return sendError(res, 400, "Duplicate seats are not allowed");
  }

  const totalSelected = seatIds.length + wheelchairSpaceIds.length;

  if (totalSelected === 0 || totalSelected > 6) {
    return sendError(
      res,
      400,
      "Select between one and six seats"
    );
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const showtimeResult = await client.query(
      `SELECT room_id, status, start_time
       FROM showtimes
       WHERE showtime_id = $1
       FOR UPDATE`,
      [showtimeId]
    );

    if (
      showtimeResult.rows.length === 0 ||
      showtimeResult.rows[0].status !== "scheduled" ||
      new Date(showtimeResult.rows[0].start_time) <= new Date()
    ) {
      await client.query("ROLLBACK");
      return sendError(res, 400, "This showtime is no longer available");
    }

    const roomId = showtimeResult.rows[0].room_id;

    // Lock the existing reservation.
    const reservationResult = await client.query(
      `SELECT reservation_id, user_id, showtime_id,
              customer_email, status, expires_at
       FROM reservations
       WHERE reservation_id = $1
       FOR UPDATE`,
      [reservationId]
    );

    if (reservationResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Reservation not found");
    }
    const reservation = reservationResult.rows[0];

   // Only the original customer can update this reservation.
    if (
      !ownsReservation(req, reservation) ||
      reservation.customer_email !== customerEmail.trim().toLowerCase() ||
      Number(reservation.showtime_id) !== Number(showtimeId)
    ) {
      await client.query("ROLLBACK");
      return sendError(res, 403, "You cannot update this reservation");
    }

    if (
      reservation.status !== "active" ||
      new Date(reservation.expires_at) <= new Date()
    ) {
      await client.query("ROLLBACK");
      return sendError(res, 410, "This reservation has expired");
    }

    // Verify regular seats belong to this auditorium and are active.
    if (seatIds.length > 0) {
      const result = await client.query(
        `SELECT seat_id, status
         FROM seats
         WHERE room_id = $1
           AND seat_id = ANY($2::int[])
         ORDER BY seat_id
         FOR UPDATE`,
        [roomId, seatIds]
      );

      if (
        result.rows.length !== seatIds.length ||
        result.rows.some((seat) => seat.status !== "active")
      ) {
        await client.query("ROLLBACK");
        return sendError(res, 400, "One or more selected seats are unavailable");
      }
    }

    // Verify wheelchair spaces belong to this auditorium and are active.
    if (wheelchairSpaceIds.length > 0) {
      const result = await client.query(
        `SELECT wheelchair_space_id, status
         FROM wheelchair_spaces
         WHERE room_id = $1
           AND wheelchair_space_id = ANY($2::int[])
         ORDER BY wheelchair_space_id
         FOR UPDATE`,
        [roomId, wheelchairSpaceIds]
      );

      if (
        result.rows.length !== wheelchairSpaceIds.length ||
        result.rows.some((space) => space.status !== "active")
      ) {
        await client.query("ROLLBACK");
        return sendError(
          res,
          400,
          "One or more wheelchair spaces are unavailable"
        );
      }
    }

    // Release seats removed from this reservation.
    await client.query(
      `UPDATE showtime_seat_allocations
       SET status = 'released',
           reservation_id = NULL,
           expires_at = NULL
       WHERE reservation_id = $1
         AND status = 'held'
         AND seat_id IS NOT NULL
         AND NOT (seat_id = ANY($2::int[]))`,
      [reservationId, seatIds]
    );

    // Release wheelchair spaces removed from this reservation.
    await client.query(
      `UPDATE showtime_seat_allocations
       SET status = 'released',
           reservation_id = NULL,
           expires_at = NULL
       WHERE reservation_id = $1
         AND status = 'held'
         AND wheelchair_space_id IS NOT NULL
         AND NOT (wheelchair_space_id = ANY($2::int[]))`,
      [reservationId, wheelchairSpaceIds]
    );

    // Add new seats, or keep seats already held by this reservation.
    for (const seatId of seatIds) {
      const result = await client.query(
        `INSERT INTO showtime_seat_allocations (
           showtime_id, room_id, seat_id,
           reservation_id, status, expires_at
         )
         VALUES ($1, $2, $3, $4, 'held', $5)
         ON CONFLICT (showtime_id, seat_id)
         WHERE seat_id IS NOT NULL
          AND status IN ('held', 'booked')
         DO UPDATE SET
           reservation_id = EXCLUDED.reservation_id,
           status = 'held',
           expires_at = EXCLUDED.expires_at,
           booking_id = NULL,
           base_price = NULL,
           final_price = NULL,
           applied_policies = '[]'::jsonb
         WHERE showtime_seat_allocations.status = 'released'
            OR (showtime_seat_allocations.status = 'held'
                 AND showtime_seat_allocations.reservation_id = EXCLUDED.reservation_id)
         RETURNING allocation_id`,
        [
          showtimeId,
          roomId,
          seatId,
          reservationId,
          reservation.expires_at,
        ]
      );

      if (result.rows.length === 0) {
        throw new Error("SEAT_ALREADY_RESERVED");
      }
    }

    for (const spaceId of wheelchairSpaceIds) {
      const result = await client.query(
        `INSERT INTO showtime_seat_allocations (
           showtime_id, room_id, wheelchair_space_id,
           reservation_id, status, expires_at
         )
         VALUES ($1, $2, $3, $4, 'held', $5)
         ON CONFLICT (showtime_id, wheelchair_space_id)
         WHERE wheelchair_space_id IS NOT NULL
          AND status IN ('held', 'booked')
         DO UPDATE SET
           reservation_id = EXCLUDED.reservation_id,
           status = 'held',
           expires_at = EXCLUDED.expires_at,
           booking_id = NULL,
           base_price = NULL,
           final_price = NULL,
           applied_policies = '[]'::jsonb
         WHERE showtime_seat_allocations.status = 'released'
            OR (showtime_seat_allocations.status = 'held'
                 AND showtime_seat_allocations.reservation_id = EXCLUDED.reservation_id)
         RETURNING allocation_id`,
        [
          showtimeId,
          roomId,
          spaceId,
          reservationId,
          reservation.expires_at,
        ]
      );

      if (result.rows.length === 0) {
        throw new Error("SEAT_ALREADY_RESERVED");
      }
    }

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Reservation updated successfully",
      data: {
        reservationId,
        showtimeId,
        customerEmail: reservation.customer_email,
        status: reservation.status,
        expiresAt: reservation.expires_at,
        reservedSeatCount: totalSelected,
        seatIds,
        wheelchairSpaceIds,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating reservation:", error);

    if (error.message === "SEAT_ALREADY_RESERVED" || error.code === "23505") {
      return sendError(
        res,
        409,
        "One or more selected seats have just been reserved. Please refresh the seat map."
      );
    }

    return sendError(res, 500, "Failed to update reservation");
  } finally {
    client.release();
  }
}

// GET /api/reservations/:id
export async function getReservation(req, res) {
  const reservationId = Number(req.params.id);

  // Validate reservation ID
  if (!Number.isSafeInteger(reservationId) || reservationId <= 0) {
    return sendError(res, 400, "Invalid reservation ID");
  }

  try {
    // Retrieve reservation from the database
    const reservationResult = await pool.query(
      `SELECT reservation_id, user_id, showtime_id,
              customer_email, status, created_at, expires_at
       FROM reservations
       WHERE reservation_id = $1`,
      [reservationId]
    );

    if (reservationResult.rows.length === 0) {
      return sendError(res, 404, "Reservation not found");
    }

    const reservation = reservationResult.rows[0];

    // Check reservation ownership or staff/admin authorization
    if (!canManageReservation(req, reservation)) {
      return sendError(res, 403, "Access denied");
    }

    // Determine the current reservation status
    let currentStatus = reservation.status;

    if (
      currentStatus === "active" &&
      new Date(reservation.expires_at).getTime() <= Date.now()
    ) {
      currentStatus = "expired";
    }

    // Retrieve seats and wheelchair spaces associated with the reservation.
    const seatsResult = await pool.query(
      `SELECT seat_id, wheelchair_space_id
       FROM showtime_seat_allocations
       WHERE reservation_id = $1
       ORDER BY seat_id, wheelchair_space_id`,
      [reservationId]
    );

    const seatIds = seatsResult.rows
      .filter((seat) => seat.seat_id != null)
      .map((seat) => seat.seat_id);

    const wheelchairSpaceIds = seatsResult.rows
      .filter((seat) => seat.wheelchair_space_id != null)
      .map((seat) => seat.wheelchair_space_id);

    // Return reservation details
    return res.status(200).json({
      success: true,
      data: {
        id: reservation.reservation_id,
        reservationId: reservation.reservation_id,
        showtimeId: reservation.showtime_id,
        customerEmail: reservation.customer_email,
        seatIds,
        wheelchairSpaceIds,
        reservedSeatCount: seatIds.length + wheelchairSpaceIds.length,
        status: currentStatus,
        createdAt: reservation.created_at,
        expiresAt: reservation.expires_at,
      },
    });

  } catch (error) {
    console.error("Error retrieving reservation:", error);

    return sendError(res, 500, "Failed to retrieve reservation");
  }
}

// DELETE /api/reservations/:id
export async function cancelReservation(req, res) {
  const reservationId = Number(req.params.id);

  // Validate reservation ID
  if (!Number.isSafeInteger(reservationId) || reservationId <= 0) {
    return sendError(res, 400, "Invalid reservation ID");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Find the reservation's showtime
    const lookupResult = await client.query(
      `SELECT showtime_id
       FROM reservations
       WHERE reservation_id = $1`,
      [reservationId]
    );

    if (lookupResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Reservation not found");
    }

    const showtimeId = lookupResult.rows[0].showtime_id;

    // Lock the showtime first
    await client.query(
      `SELECT showtime_id
       FROM showtimes
       WHERE showtime_id = $1
       FOR UPDATE`,
      [showtimeId]
    );

    // Retrieve and lock the reservation
    const reservationResult = await client.query(
      `SELECT reservation_id, user_id, status, expires_at
       FROM reservations
       WHERE reservation_id = $1
       FOR UPDATE`,
      [reservationId]
    );

    if (reservationResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Reservation not found");
    }

    const reservation = reservationResult.rows[0];

    // Check reservation ownership or staff/admin authorization
    if (!canManageReservation(req, reservation)) {
      await client.query("ROLLBACK");
      return sendError(res, 403, "Access denied");
    }


    // Prevent cancellation of converted reservations
    if (reservation.status === "converted") {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Converted reservations cannot be cancelled");
    }

    // Check whether the reservation is already cancelled
    if (reservation.status === "cancelled") {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Reservation is already cancelled");
    }

    // Check whether the reservation has expired
    if (
      reservation.status === "expired" ||
      new Date(reservation.expires_at).getTime() <= Date.now()
    ) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Reservation has expired");
    }

    // Update reservation status
    await client.query(
      `UPDATE reservations
       SET status = 'cancelled'
       WHERE reservation_id = $1`,
      [reservationId]
    );

    // Release seats held by this reservation
    await client.query(
      `UPDATE showtime_seat_allocations
       SET status = 'released',
           reservation_id = NULL,
           booking_id = NULL,
           expires_at = NULL
       WHERE reservation_id = $1
         AND status = 'held'`,
      [reservationId]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Reservation cancelled successfully",
      data: {
        id: reservationId,
        status: "cancelled",
      },
    });

  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Error cancelling reservation:", error);

    return sendError(res, 500, "Failed to cancel reservation");

  } finally {
    client.release();
  }
}

// GET /api/reservations
// Retrieve reservations for authorized staff and admins.
export async function getReservations(req, res) {
  try {
    const result = await pool.query(`
      SELECT
        r.reservation_id AS id,
        r.customer_email AS "customerEmail",
        COALESCE(u.full_name, 'Guest Customer') AS customer,
        m.title AS movie,
        t.name AS theater,
        rm.name AS room,
        sh.start_time AS "showtime",
        r.created_at AS "createdAt",
        r.expires_at AS "expiresAt",

        CASE
          WHEN r.status = 'active'
            AND r.expires_at <= NOW()
          THEN 'expired'
          ELSE r.status
        END AS status,

        COALESCE(
          (
            SELECT json_agg(
              CASE
                WHEN s.seat_id IS NOT NULL THEN
                  CONCAT(
                    'Row ', s.row_number,
                    ', Seat ', s.seat_number
                  )
                WHEN ws.wheelchair_space_id IS NOT NULL THEN
                  CONCAT(
                    'Wheelchair Space ', ws.space_number
                  )
              END
              ORDER BY s.row_number, s.seat_number, ws.space_number
            )
            FROM showtime_seat_allocations a
            LEFT JOIN seats s
              ON a.seat_id = s.seat_id
            LEFT JOIN wheelchair_spaces ws
              ON a.wheelchair_space_id = ws.wheelchair_space_id
            WHERE a.reservation_id = r.reservation_id
          ),
          '[]'::json
        ) AS seats

      FROM reservations r
      JOIN showtimes sh
        ON r.showtime_id = sh.showtime_id
      JOIN movies m
        ON sh.movie_id = m.movie_id
      JOIN rooms rm
        ON sh.room_id = rm.room_id
      JOIN theaters t
        ON rm.theater_id = t.theater_id
      LEFT JOIN users u
        ON r.user_id = u.user_id

      ORDER BY r.created_at DESC
    `);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error retrieving reservations:", error);

    return sendError(res, 500, "Failed to retrieve reservations");
  }
}