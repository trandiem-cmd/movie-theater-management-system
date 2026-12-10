
import pool from "../config/database.js";

// Get active pricing policies
export const getPricing = async (req, res) => {
  try {
    const theaterId = req.query.theaterId
      ? Number(req.query.theaterId)
      : null;

    if (
      theaterId !== null &&
      (!Number.isInteger(theaterId) || theaterId <= 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid theater ID.",
      });
    }

    const result = await pool.query(
      `
        SELECT
          policy_id,
          name,
          description,
          adjustment_type,
          adjustment_percentage,
          scope,
          theater_id,
          conditions,
          priority,
          start_date,
          end_date
        FROM pricing_policies
        WHERE is_active = TRUE
          AND (start_date IS NULL OR start_date <= NOW())
          AND (end_date IS NULL OR end_date > NOW())
          AND (
            scope = 'all_theaters'
            OR (scope = 'specific_theater' AND theater_id = $1)
          )
        ORDER BY priority ASC, policy_id ASC;
      `,
      [theaterId]
    );

    return res.json({
      success: true,
      policies: result.rows,
    });
  } catch (error) {
    console.error("Get pricing error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve pricing policies.",
    });
  }
};

// Calculate an individual ticket price
export const calculatePricing = async (req, res) => {
  try {
    const { showtimeId, ticketType } = req.body || {};

    // 1. Validate showtime ID.
    const id = Number(showtimeId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid showtime ID is required.",
      });
    }

    // The frontend may send "adult"; normalize it to "regular".
    const normalizedTicketType =
      ticketType === "adult" ? "regular" : ticketType;

    const validTicketTypes = [
      "regular",
      "child",
      "wheelchair",
    ];

    if (!validTicketTypes.includes(normalizedTicketType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket type.",
      });
    }

    // 2. Identify this ticket's position in the current booking.
    // The frontend should send 1 for the first ticket, 2 for
    // the second ticket, and so on.
    const ticketNumberInBooking = Number(
      req.body?.ticketNumberInBooking ?? 1
    );

    if (
      !Number.isSafeInteger(ticketNumberInBooking) ||
      ticketNumberInBooking < 1 ||
      ticketNumberInBooking > 6
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid ticket number in booking.",
      });
    }

    // 3. Retrieve showtime price and determine whether this is
    // the movie's first scheduled/completed screening at this cinema.
    // The check includes every room in the same theater.
    const showtimeResult = await pool.query(
      `
        SELECT
          s.showtime_id,
          s.movie_id,
          s.start_time,
          s.base_price,
          r.theater_id,
          NOT EXISTS (
            SELECT 1
            FROM showtimes earlier
            JOIN rooms earlier_room
              ON earlier_room.room_id = earlier.room_id
            WHERE earlier.movie_id = s.movie_id
              AND earlier_room.theater_id = r.theater_id
              AND earlier.start_time < s.start_time
              AND earlier.status IN ('scheduled', 'completed')
          ) AS is_first_public_screening
        FROM showtimes s
        JOIN rooms r
          ON r.room_id = s.room_id
        WHERE s.showtime_id = $1
          AND s.status = 'scheduled'
      `,
      [id]
    );

    if (showtimeResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Showtime not found or unavailable.",
      });
    }

    const showtime = showtimeResult.rows[0];

    // Work in integer cents to avoid floating-point price errors.
    const basePriceCents = Math.round(
      Number(showtime.base_price) * 100
    );

    if (
      !Number.isSafeInteger(basePriceCents) ||
      basePriceCents < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid showtime ticket price.",
      });
    }

    let finalPriceCents = basePriceCents;
    const appliedPolicies = [];

    // 4. First public screening surcharge: +15%.
    if (showtime.is_first_public_screening) {
      finalPriceCents = Math.round(
        finalPriceCents * 1.15
      );

      appliedPolicies.push({
        type: "first_public_screening_surcharge",
        name: "First public screening surcharge",
        adjustment_type: "surcharge",
        adjustment_percentage: 15,
      });
    }

    // 5. Child discount: -50%, after the surcharge.
    if (normalizedTicketType === "child") {
      finalPriceCents = Math.round(
        finalPriceCents * 0.5
      );

      appliedPolicies.push({
        type: "child_discount",
        name: "Child discount",
        adjustment_type: "discount",
        adjustment_percentage: 50,
        verification: "required_at_entrance",
      });
    }

    // 6. Loyalty discount: -50% on the tenth eligible ticket only.
    const sessionUserId =
      req.session?.user?.user_id ?? null;

    let previousTicketCount = 0;
    let loyaltyDiscountApplied = false;

    if (sessionUserId) {
      const loyaltyResult = await pool.query(
        `
          SELECT COUNT(*)::integer AS total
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
            )
        `,
        [sessionUserId]
      );

      previousTicketCount = Number(
        loyaltyResult.rows[0].total
      );

      const currentTicketNumber =
        previousTicketCount + ticketNumberInBooking;

      if (currentTicketNumber % 10 === 0) {
        finalPriceCents = Math.round(
          finalPriceCents * 0.5
        );

        loyaltyDiscountApplied = true;

        appliedPolicies.push({
          type: "loyalty_discount",
          name: "Tenth eligible ticket discount",
          adjustment_type: "discount",
          adjustment_percentage: 50,
          milestone: currentTicketNumber,
        });
      }
    }

    // 7. Return calculated price.
    return res.json({
      success: true,
      pricing: {
        showtimeId: id,
        ticketType: normalizedTicketType,
        ticketNumberInBooking,
        basePrice: Number(
          (basePriceCents / 100).toFixed(2)
        ),
        finalPrice: Number(
          (finalPriceCents / 100).toFixed(2)
        ),
        isFirstPublicScreening:
          showtime.is_first_public_screening,
        previousTicketCount,
        loyaltyDiscountApplied,
        appliedPolicies,
      },
    });
  } catch (error) {
    console.error("Calculate pricing error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not calculate ticket price.",
    });
  }
};
