import pool from "../config/database.js";
import { randomBytes } from "node:crypto";
import { createCheckoutSessionForBooking } from "./payment.controller.js";

const isValidId = (value) =>
  Number.isSafeInteger(value) && value > 0;

const isValidQuantity = (value) =>
  Number.isSafeInteger(value) && value >= 0;

function sendError(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

function generateBookingCode() {
  return `RIO-${randomBytes(3)
    .toString("hex")
    .toUpperCase()}`;
}

// Convert PostgreSQL NUMERIC price to integer cents.
function toCents(value) {
  return Math.round(Number(value) * 100);
}

function fromCents(value) {
  return (value / 100).toFixed(2);
}

// Normalize email for comparison.
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

// POST /api/bookings
export async function createBooking(req, res) {
  const {
    reservationId,
    bookingType,
    tickets,
    ticketAssignments,
    customerEmail,
  } = req.body || {};

  // 1. Validate reservation ID.
  if (!isValidId(reservationId)) {
    return sendError(res, 400, "Invalid reservation ID");
  }

  // 2. Validate booking type.
  if (!["reserve", "buy_now"].includes(bookingType)) {
    return sendError(res, 400, "Invalid booking type");
  }

// 3. Validate ticket assignments.
if (
  !Array.isArray(ticketAssignments) ||
  ticketAssignments.length < 1 ||
  ticketAssignments.length > 6
) {
  return sendError(
    res,
    400,
    "Select between one and six tickets"
  );
}

const allowedTicketTypes = [
  "adult",
  "child",
  "wheelchair",
];

const seenSeatIds = new Set();
const seenWheelchairIds = new Set();

for (const assignment of ticketAssignments) {
  if (!assignment || typeof assignment !== "object") {
    return sendError(res, 400, "Invalid ticket assignment");
  }

  const {
    seatId,
    wheelchairSpaceId,
    ticketType,
  } = assignment;

  if (!allowedTicketTypes.includes(ticketType)) {
    return sendError(res, 400, "Invalid ticket type");
  }

  const hasSeatId = seatId != null;
  const hasWheelchairId = wheelchairSpaceId != null;

  if (hasSeatId === hasWheelchairId) {
    return sendError(
      res,
      400,
      "Each ticket must reference exactly one seat or wheelchair space"
    );
  }

 // Get current logged-in user.

  if (hasSeatId) {
    if (!isValidId(seatId)) {
      return sendError(res, 400, "Invalid seat ID");
    }

    if (ticketType === "wheelchair") {
      return sendError(
        res,
        400,
        "A normal seat cannot have wheelchair ticket type"
      );
    }

    if (seenSeatIds.has(seatId)) {
      return sendError(res, 400, "Duplicate seat assignment");
    }

    seenSeatIds.add(seatId);
  }

  if (hasWheelchairId) {
    if (!isValidId(wheelchairSpaceId)) {
      return sendError(
        res,
        400,
        "Invalid wheelchair space ID"
      );
    }

    if (ticketType !== "wheelchair") {
      return sendError(
        res,
        400,
        "A wheelchair space must have wheelchair ticket type"
      );
    }

    if (seenWheelchairIds.has(wheelchairSpaceId)) {
      return sendError(
        res,
        400,
        "Duplicate wheelchair space assignment"
      );
    }

    seenWheelchairIds.add(wheelchairSpaceId);
  }
}

// Calculate quantities from assignments.
const adultCount = ticketAssignments.filter(
  (item) => item.ticketType === "adult"
).length;

const childCount = ticketAssignments.filter(
  (item) => item.ticketType === "child"
).length;

const wheelchairCount = ticketAssignments.filter(
  (item) => item.ticketType === "wheelchair"
).length;

const totalTickets = ticketAssignments.length;

// Validate counts sent by frontend for consistency.
const {
  regular,
  child,
  wheelchair,
} = tickets || {};

if (
  !isValidQuantity(regular) ||
  !isValidQuantity(child) ||
  !isValidQuantity(wheelchair)
) {
  return sendError(res, 400, "Invalid ticket quantities");
}

if (
  regular !== adultCount ||
  child !== childCount ||
  wheelchair !== wheelchairCount
) {
  return sendError(
    res,
    400,
    "Ticket quantities do not match ticket assignments"
  );
}

  // 4. Get current logged-in user.
  const sessionUserId = req.session?.user?.user_id ?? null;

const isStaffUser = ["staff", "admin"].includes(
  String(req.session?.user?.role || "").toLowerCase()
);

// Reserve is available to registered customers and authorized staff.
if (
  bookingType === "reserve" &&
  !sessionUserId &&
  !isStaffUser
) {
  return sendError(
    res,
    401,
    "You must sign in to reserve tickets"
  );
}

  // Guest Buy Now requires a valid email.
  const normalizedCustomerEmail = normalizeEmail(customerEmail);

  if (
    !sessionUserId &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedCustomerEmail)
  ) {
    return sendError(
      res,
      400,
      "A valid customer email is required"
    );
  }

  const client = await pool.connect();

  let transactionStarted = false;
  let clientReleased = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Retrieve the showtime ID before acquiring locks.
    const reservationLookup = await client.query(
      `SELECT showtime_id
       FROM reservations
       WHERE reservation_id = $1`,
      [reservationId]
    );

    if (reservationLookup.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(res, 404, "Reservation not found");
    }

    const showtimeId = reservationLookup.rows[0].showtime_id;

    // Lock showtime before reservation to match reservation operations.
    const showtimeLock = await client.query(
      `SELECT showtime_id
       FROM showtimes
       WHERE showtime_id = $1
       FOR UPDATE`,
      [showtimeId]
    );

    if (showtimeLock.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(res, 404, "Showtime not found");
    }

    // 5. Lock reservation.
    const reservationResult = await client.query(
      `SELECT
          reservation_id,
          user_id,
          showtime_id,
          customer_email,
          booking_method,
          status,
          expires_at,
          (expires_at > clock_timestamp()) AS is_valid
       FROM reservations
       WHERE reservation_id = $1
       FOR UPDATE`,
      [reservationId]
    );

    if (reservationResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(res, 404, "Reservation not found");
    }

    const reservation = reservationResult.rows[0];

    // Revalidate the showtime after acquiring both locks.
    if (Number(reservation.showtime_id) !== Number(showtimeId)) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(res, 409, "Reservation showtime has changed");
    }

    // 6. Check reservation ownership.
    const userRole = req.session?.user?.role;

    const isStaff = ["staff", "admin"].includes(
      String(userRole || "").toLowerCase()
    );

    const isStaffCounterReservation =
      isStaff &&
      reservation.booking_method === "counter" &&
      bookingType === "reserve";

      let loyaltyUserId = isStaffCounterReservation
        ? reservation.user_id
        : sessionUserId;

    if (
      !isStaffCounterReservation &&
      (
        reservation.user_id == null
          ? sessionUserId != null ||
            !(req.session?.guestReservationIds ?? []).includes(reservationId)
          : Number(reservation.user_id) !== Number(sessionUserId)
      )
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        403,
        "You cannot create a booking from this reservation"
      );
    }

   // 7. Verify customer email.
    if (
      (isStaffCounterReservation || !sessionUserId) &&
      (
        !normalizedCustomerEmail ||
        normalizeEmail(reservation.customer_email) !== normalizedCustomerEmail
      )
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        403,
        "Customer email does not match the reservation"
      );
    }
    // Identify registered customers for staff-created counter reservations.
    if (isStaffCounterReservation && !loyaltyUserId) {
      const customerResult = await client.query(
        `
        SELECT user_id
        FROM users
        WHERE LOWER(BTRIM(email)) = $1
        LIMIT 1
        `,
        [normalizedCustomerEmail]
      );

      loyaltyUserId = customerResult.rows[0]?.user_id ?? null;
    }
    // 8. Check reservation status and expiry.
    if (
      reservation.status !== "active" ||
      !reservation.is_valid
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        410,
        "Reservation has expired or is no longer active"
      );
    }

    // 9. Read locked showtime and calculate Booking expiry.
    const showtimeResult = await client.query(
      `SELECT
          s.showtime_id,
          s.movie_id,
          s.room_id,
          r.theater_id,
          s.door_open_time,
          s.start_time,
          s.base_price,
          s.status,

          NOT EXISTS (
            SELECT 1
            FROM showtimes earlier
            JOIN rooms earlier_room
              ON earlier_room.room_id = earlier.room_id
            WHERE earlier.movie_id = s.movie_id
              AND earlier_room.theater_id = r.theater_id
              AND earlier.start_time < s.start_time
              AND earlier.status IN ('scheduled', 'completed')
          ) AS is_first_public_screening,

         CASE
  WHEN $2 = 'reserve'
    THEN s.door_open_time
  ELSE LEAST(
    statement_timestamp() + INTERVAL '30 minutes',
    s.start_time
  )
END AS booking_expires_at,

          statement_timestamp() AS database_time

      FROM showtimes s
      JOIN rooms r
        ON r.room_id = s.room_id
      WHERE s.showtime_id = $1`,
      [showtimeId, bookingType]
    );

    if (showtimeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(res, 404, "Showtime not found");
    }

    const showtime = showtimeResult.rows[0];

    if (showtime.status !== "scheduled") {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        400,
        "This showtime is no longer available"
      );
    }

    if (
      new Date(showtime.door_open_time) <=
      new Date(showtime.database_time)
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        400,
        "Doors have already opened for this showtime"
      );
    }

    if (
      new Date(showtime.booking_expires_at) <=
      new Date(showtime.database_time)
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        400,
        "There is not enough time to create this booking"
      );
    }

    // 10. Lock user row to serialize Loyalty calculations.
    if (loyaltyUserId) {
      const userResult = await client.query(
        `SELECT user_id
         FROM users
         WHERE user_id = $1
         FOR UPDATE`,
        [loyaltyUserId]
      );

      if (userResult.rows.length === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return sendError(res, 401, "User not found");
      }
    }

    // 11. Get seats held by this reservation.
    const allocationsResult = await client.query(
      `SELECT
          allocation_id,
          seat_id,
          wheelchair_space_id
       FROM showtime_seat_allocations
       WHERE reservation_id = $1
         AND showtime_id = $2
         AND status = 'held'
       ORDER BY allocation_id
       FOR UPDATE`,
      [reservationId, reservation.showtime_id]
    );

    const allocations = allocationsResult.rows;

    const normalSeats = allocations.filter(
      (item) => item.seat_id != null
    );

    const wheelchairSpaces = allocations.filter(
      (item) => item.wheelchair_space_id != null
    );

    // 12. Verify ticket assignments against held allocations.
    if (
      allocations.length !== totalTickets ||
      normalSeats.length !== adultCount + childCount ||
      wheelchairSpaces.length !== wheelchairCount
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        400,
        "Ticket assignments do not match reserved seats"
      );
    }

    // 13. Match assignments with actual database allocations.
    const seatAllocationMap = new Map(
      normalSeats.map((allocation) => [
        Number(allocation.seat_id),
        allocation,
      ])
    );

    const wheelchairAllocationMap = new Map(
      wheelchairSpaces.map((allocation) => [
        Number(allocation.wheelchair_space_id),
        allocation,
      ])
    );

    const assignedAllocationIds = new Set();
    const ticketAllocations = [];

    for (const assignment of ticketAssignments) {
      let allocation;

      if (assignment.seatId != null) {
        allocation = seatAllocationMap.get(
          Number(assignment.seatId)
        );
      } else {
        allocation = wheelchairAllocationMap.get(
          Number(assignment.wheelchairSpaceId)
        );
      }

      if (!allocation) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return sendError(
          res,
          400,
          "A selected seat does not belong to this reservation"
        );
      }

      const allocationId = Number(allocation.allocation_id);

      if (assignedAllocationIds.has(allocationId)) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return sendError(
          res,
          400,
          "A reserved seat has been assigned more than once"
        );
      }

      assignedAllocationIds.add(allocationId);

      ticketAllocations.push({
        ...allocation,
        ticketType: assignment.ticketType,
      });
    }

    // Every held allocation must be assigned exactly once.
    if (assignedAllocationIds.size !== allocations.length) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return sendError(
        res,
        400,
        "Some reserved seats have not been assigned"
      );
    }

// 14. Calculate ticket prices.
// Order:
// 1. Base price
// 2. First public screening surcharge (+15%)
// 3. Child discount (-50%)

const basePriceCents = toCents(showtime.base_price);

if (
  !Number.isSafeInteger(basePriceCents) ||
  basePriceCents < 0
) {
  throw new Error("INVALID_SHOWTIME_BASE_PRICE");
}

for (const allocation of ticketAllocations) {
  allocation.basePriceCents = basePriceCents;
  allocation.policies = [];

  let currentPriceCents = basePriceCents;

  // First public screening surcharge.
  if (showtime.is_first_public_screening) {
    currentPriceCents = Math.round(
      currentPriceCents * 1.15
    );

    allocation.policies.push({
      type: "first_public_screening_surcharge",
      percentage: 15,
    });
  }

  // Child discount after the surcharge.
  if (allocation.ticketType === "child") {
    currentPriceCents = Math.round(
      currentPriceCents * 0.5
    );

    allocation.policies.push({
      type: "child_discount",
      percentage: 50,
      verification: "required_at_entrance",
    });
  }

  allocation.finalPriceCents = currentPriceCents;
}

    // 15. Count previously successful tickets.
    // All ticket types count toward Loyalty.
    // Only paid and confirmed Bookings are counted.
    let previousCount = 0;

    if (loyaltyUserId) {
      const loyaltyResult = await client.query(
        `SELECT COUNT(*)::integer AS total
         FROM showtime_seat_allocations a
         JOIN bookings b
           ON b.booking_id = a.booking_id
         JOIN reservations r
           ON r.reservation_id = b.reservation_id
         WHERE r.user_id = $1
           AND a.status = 'booked'
           AND b.status = 'confirmed'
           AND b.payment_status = 'paid'
           AND EXISTS (
             SELECT 1
             FROM payments p
             WHERE p.booking_id = b.booking_id
               AND p.payment_status = 'success'
           )`,
        [loyaltyUserId]
      );

      previousCount = Number(loyaltyResult.rows[0].total);
    }

    // 16. Create Booking.
    const bookingResult = await client.query(
      `INSERT INTO bookings (
          reservation_id,
          booking_code,
          total_amount,
          adult_count,
          child_count,
          wheelchair_count,
          status,
          payment_status,
          expires_at
      )
      VALUES ($1, $2, 0, $3, $4, $5, 'pending', 'unpaid', $6)
      RETURNING
          booking_id,
          booking_code,
          adult_count,
          child_count,
          wheelchair_count,
          status,
          payment_status,
          expires_at`,
      [
        reservationId,
        generateBookingCode(),
        adultCount,
        childCount,
        wheelchairCount,
        showtime.booking_expires_at,
      ]
    );

    const booking = bookingResult.rows[0];


    // 17. Claim Loyalty milestones.
    // Only registered customers can claim rewards.
    // An already claimed or consumed milestone cannot be claimed again.

    let successfulClaims = [];

    if (loyaltyUserId) {
      const discountCount =
        Math.floor((previousCount + totalTickets) / 10) -
        Math.floor(previousCount / 10);

      for (let i = 1; i <= discountCount; i++) {
        const milestone =
          (Math.floor(previousCount / 10) + i) * 10;

        const claimResult = await client.query(
          `INSERT INTO loyalty_discount_claims (
              user_id,
              booking_id,
              milestone_number,
              status,
              expires_at
           )
           SELECT $1, $2, $3, 'claimed', $4
           WHERE NOT EXISTS (
             SELECT 1
             FROM loyalty_discount_claims
             WHERE user_id = $1
               AND milestone_number = $3
               AND status IN ('claimed', 'consumed')
           )
           ON CONFLICT DO NOTHING
           RETURNING claim_id, milestone_number`,
          [
            loyaltyUserId,
            booking.booking_id,
            milestone,
            booking.expires_at,
          ]
        );

        if (claimResult.rows.length > 0) {
          successfulClaims.push(claimResult.rows[0]);
        }
      }
    }

  // 18. Apply Loyalty discount.
  // Each successful milestone applies to exactly
  // the corresponding tenth eligible ticket.

  let loyaltyDiscountedTicketCount = 0;

  for (const claim of successfulClaims) {
    const milestone = Number(claim.milestone_number);

    // Find the exact ticket corresponding to this milestone.
    const ticketIndex = milestone - previousCount - 1;

    const allocation = ticketAllocations[ticketIndex];

    if (!allocation) {
      throw new Error("LOYALTY_MILESTONE_TICKET_NOT_FOUND");
    }

    allocation.finalPriceCents = Math.round(
      allocation.finalPriceCents * 0.5
    );

    allocation.policies.push({
      type: "loyalty_discount",
      percentage: 50,
      milestone,
    });

    loyaltyDiscountedTicketCount++;
  }
    // 19. Calculate final Booking total.
    const totalAmountCents = ticketAllocations.reduce(
      (sum, allocation) =>
        sum + allocation.finalPriceCents,
      0
    );

    const totalAmount = fromCents(totalAmountCents);

    // 20. Transfer allocations from Reservation to Booking.
    for (const allocation of ticketAllocations) {
      const updateResult = await client.query(
        `UPDATE showtime_seat_allocations
         SET status = 'booked',
             booking_id = $1,
             base_price = $2,
             final_price = $3,
             applied_policies = $4::jsonb,
             ticket_type = $5,
             expires_at = NULL
         WHERE allocation_id = $6
           AND reservation_id = $7
           AND showtime_id = $8
           AND status = 'held'
         RETURNING allocation_id`,
        [
          booking.booking_id,
          fromCents(allocation.basePriceCents),
          fromCents(allocation.finalPriceCents),
          JSON.stringify(allocation.policies),
          allocation.ticketType,
          allocation.allocation_id,
          reservationId,
          reservation.showtime_id,
        ]
      );

      if (updateResult.rows.length === 0) {
        throw new Error("ALLOCATION_TRANSFER_FAILED");
      }
    }

    // 21. Update Booking total.
    await client.query(
      `UPDATE bookings
       SET total_amount = $1,
           updated_at = NOW()
       WHERE booking_id = $2`,
      [totalAmount, booking.booking_id]
    );

    // 22. Create Payment.
    const paymentMethod =
      bookingType === "reserve" ? "at_counter" : "online";

    await client.query(
      `INSERT INTO payments (
          booking_id,
          amount,
          payment_method,
          payment_status
       )
       VALUES ($1, $2, $3, 'pending')`,
      [
        booking.booking_id,
        totalAmount,
        paymentMethod,
      ]
    );

    // 23. Convert Reservation.
    await client.query(
      `UPDATE reservations
       SET status = 'converted',
           payment_method = $1
       WHERE reservation_id = $2`,
      [paymentMethod, reservationId]
    );

    // 24. Commit database transaction.
    await client.query("COMMIT");
    transactionStarted = false;

    // Release DB connection before making Stripe API request.
    client.release();
    clientReleased = true;

    // 25. Create Stripe Checkout Session for Buy Now.
    let checkoutUrl = null;
    let checkoutError = null;

    if (bookingType === "buy_now") {
      try {
        const checkout = await createCheckoutSessionForBooking(
          booking.booking_id
        );

        checkoutUrl = checkout.checkoutUrl;
      } catch (error) {
        // Booking has already been committed.
        // Do not pretend that Booking creation failed.
        console.error(
          "Stripe Checkout Session creation failed:",
          error
        );

        checkoutError =
          "Booking was created, but the payment session could not be started.";
      }
    }

    // 26. Return Booking result.
    return res.status(201).json({
      success: true,
      message: checkoutError
        ? checkoutError
        : "Booking created successfully",

      data: {
        bookingId: booking.booking_id,
        bookingCode: booking.booking_code,
        reservationId,
        bookingType,

        status: "pending",
        paymentStatus: "unpaid",
        paymentMethod,

        totalAmount,
        currency: "EUR",

        expiresAt: booking.expires_at,

        checkoutUrl,
        checkoutError,

        ticketCount: totalTickets,

        tickets: ticketAllocations.map((allocation) => ({
          allocationId: allocation.allocation_id,
          ticketType: allocation.ticketType,
          basePrice: fromCents(allocation.basePriceCents),
          finalPrice: fromCents(allocation.finalPriceCents),
          appliedPolicies: allocation.policies,
        })),

        loyalty: {
          previousTicketCount: previousCount,
          currentTicketCount: totalTickets,

          claimedMilestones: successfulClaims.map(
            (claim) => Number(claim.milestone_number)
          ),

          discountedTicketCount: loyaltyDiscountedTicketCount,
        },
      },
    });
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Booking transaction rollback failed:", rollbackError);
      }
    }

    console.error("Error creating booking:", error);

    if (error.code === "23505") {
      return sendError(
        res,
        409,
        "A booking already exists for this reservation"
      );
    }

    if (error.message === "ALLOCATION_TRANSFER_FAILED") {
      return sendError(
        res,
        409,
        "Reserved seats could not be transferred. Please try again."
      );
    }

    if (error.message === "INVALID_SHOWTIME_BASE_PRICE") {
      return sendError(
        res,
        400,
        "Invalid showtime ticket price"
      );
    }

    return sendError(
      res,
      500,
      "Failed to create booking"
    );
  } finally {
    if (!clientReleased) {
      client.release();
    }
  }
}
// PATCH /api/bookings/:id/cancel
// Cancel a booking by authorized Staff or Admin.
export async function cancelBooking(req, res) {
  const bookingId = Number(req.params.id);

  if (!isValidId(bookingId)) {
    return sendError(res, 400, "Invalid booking ID");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the booking to prevent simultaneous changes.
    const result = await client.query(
      `SELECT booking_id, status, payment_status
       FROM bookings
       WHERE booking_id = $1
       FOR UPDATE`,
      [bookingId]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Booking not found");
    }

    const booking = result.rows[0];

    if (booking.status === "cancelled") {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Booking is already cancelled");
    }

    if (!["pending", "confirmed"].includes(booking.status)) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "This booking cannot be cancelled");
    }

    // Cancel the booking while preserving payment history.
    await client.query(
      `UPDATE bookings
       SET status = 'cancelled',
           updated_at = NOW()
       WHERE booking_id = $1`,
      [bookingId]
    );

    // Release seats while preserving ticket and booking history.
    await client.query(
      `UPDATE showtime_seat_allocations
       SET status = 'released',
           reservation_id = NULL,
           expires_at = NULL
       WHERE booking_id = $1
         AND status = 'booked'`,
      [bookingId]
    );

    // Release Loyalty claims belonging to this booking.
    await client.query(
      `UPDATE loyalty_discount_claims
       SET status = 'released'
       WHERE booking_id = $1
         AND status = 'claimed'`,
      [bookingId]
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Booking cancelled successfully",
      data: {
        bookingId,
        status: "cancelled",
        paymentStatus: booking.payment_status,
        refundProcessed: false,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Booking cancellation failed:", error);

    return sendError(res, 500, "Failed to cancel booking");
  } finally {
    client.release();
  }
}

// PATCH /api/bookings/:id/customer-cancel
// Cancel a customer's own pending and unpaid booking.
export async function cancelCustomerBooking(req, res) {
  const bookingId = Number(req.params.id);
  const userId = req.session?.user?.user_id;

  if (!isValidId(bookingId)) {
    return sendError(res, 400, "Invalid booking ID");
  }

  if (!userId) {
    return sendError(res, 401, "Please sign in to cancel this booking");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the booking and verify customer ownership.
    const result = await client.query(
      `SELECT b.booking_id, b.status, b.payment_status
       FROM bookings b
       JOIN reservations r
         ON r.reservation_id = b.reservation_id
       WHERE b.booking_id = $1
         AND r.user_id = $2
       FOR UPDATE OF b`,
      [bookingId, userId]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Booking not found");
    }

    const booking = result.rows[0];

    if (
      booking.status !== "pending" ||
      booking.payment_status !== "unpaid"
    ) {
      await client.query("ROLLBACK");
      return sendError(
        res,
        409,
        "Only pending and unpaid bookings can be cancelled online"
      );
    }

    // Cancel the booking while preserving payment history.
    await client.query(
      `UPDATE bookings
       SET status = 'cancelled',
           updated_at = NOW()
       WHERE booking_id = $1`,
      [bookingId]
    );

    // Release seats while preserving booking history.
    await client.query(
      `UPDATE showtime_seat_allocations
       SET status = 'released',
           reservation_id = NULL,
           expires_at = NULL
       WHERE booking_id = $1
         AND status = 'booked'`,
      [bookingId]
    );

    // Release Loyalty claims belonging to this booking.
    await client.query(
      `UPDATE loyalty_discount_claims
       SET status = 'released'
       WHERE booking_id = $1
         AND status = 'claimed'`,
      [bookingId]
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Booking cancelled successfully",
      data: {
        bookingId,
        status: "cancelled",
        paymentStatus: booking.payment_status,
        refundProcessed: false,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Customer booking cancellation failed:", error);

    return sendError(res, 500, "Failed to cancel booking");
  } finally {
    client.release();
  }
}
