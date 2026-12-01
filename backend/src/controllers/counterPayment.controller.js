import pool from "../config/database.js";
import { randomBytes } from "node:crypto";
import { sendBookingTicketsEmail } from "./ticketEmail.controller.js";
import {
  sendError,
  toCents,
  releaseBookingResources,
  issueTickets,
} from "./payment.controller.js";

// Retrieve counter-payment bookings for Staff and Admin.
export async function getCounterPayments(req, res) {
  try {
    const result = await pool.query(
      `SELECT
          p.payment_id AS "paymentId",
          b.booking_id AS id,
          b.booking_code AS reference,
          u.full_name AS customer,
          r.customer_email AS "customerEmail",
          m.title AS movie,
          t.name AS theater,
          rm.name AS room,
          sh.start_time AS showtime,
          b.created_at AS "createdAt",
          b.expires_at AS "expiresAt",
          b.status AS "bookingStatus",
          p.payment_status AS "paymentStatus",
          p.payment_method AS "paymentMethod",
          p.amount,
          p.paid_at AS "paidAt",

          CASE
            WHEN b.status = 'pending'
              AND b.expires_at <= NOW()
            THEN 'expired'

            WHEN b.status = 'confirmed'
              AND b.payment_status = 'paid'
              AND p.payment_status = 'success'
            THEN 'paid'

            WHEN b.status = 'pending'
              AND b.payment_status = 'unpaid'
              AND p.payment_status = 'pending'
            THEN 'pending'

            ELSE b.status
          END AS status,

          COALESCE(
            (
              SELECT json_agg(
                CASE
                  WHEN a.seat_id IS NOT NULL
                  THEN CONCAT(
                    'Row ', s.row_number,
                    ', Seat ', s.seat_number
                  )

                  WHEN a.wheelchair_space_id IS NOT NULL
                  THEN CONCAT(
                    'Wheelchair Space ', ws.space_number
                  )
                END
                ORDER BY
                  s.row_number,
                  s.seat_number,
                  ws.space_number
              )
              FROM showtime_seat_allocations a
              LEFT JOIN seats s
                ON s.seat_id = a.seat_id
              LEFT JOIN wheelchair_spaces ws
                ON ws.wheelchair_space_id =
                   a.wheelchair_space_id
              WHERE a.booking_id = b.booking_id
            ),
            '[]'::json
          ) AS seats,

          (
            SELECT COUNT(*)::integer
            FROM showtime_seat_allocations a
            WHERE a.booking_id = b.booking_id
          ) AS "ticketCount"

       FROM payments p
       JOIN bookings b
         ON b.booking_id = p.booking_id
       JOIN reservations r
         ON r.reservation_id = b.reservation_id
       JOIN users u
         ON u.user_id = r.user_id
       JOIN showtimes sh
         ON sh.showtime_id = r.showtime_id
       JOIN movies m
         ON m.movie_id = sh.movie_id
       JOIN rooms rm
         ON rm.room_id = sh.room_id
       JOIN theaters t
         ON t.theater_id = rm.theater_id

       WHERE p.payment_method = 'at_counter'

       ORDER BY b.created_at DESC`
    );

    return res.json({
      success: true,
      data: result.rows.map((payment) => ({
        ...payment,
        amount: Number(payment.amount),
      })),
    });
  } catch (error) {
    console.error("Failed to retrieve counter payments:", error);

    return sendError(
      res,
      500,
      "Failed to retrieve counter payments"
    );
  }
}


// Confirm a counter payment by authorized Staff or Admin.
export async function confirmCounterPayment(req, res) {
  const bookingId = Number(req.params.id);
  const { receivedAmount } = req.body ?? {};

  if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
    return sendError(res, 400, "Invalid booking ID");
  }

  if (
    !["number", "string"].includes(typeof receivedAmount) ||
    !/^\d+(\.\d{1,2})?$/.test(String(receivedAmount)) ||
    !Number.isSafeInteger(toCents(receivedAmount)) ||
    Number(receivedAmount) <= 0
  ) {
    return sendError(res, 400, "Invalid payment amount");
  }

  let client;
  let transactionCode;
  let issuedTickets;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    // Lock the Booking and Payment to prevent duplicate confirmation.
    const result = await client.query(
      `SELECT
          b.booking_id,
          b.status AS booking_status,
          b.payment_status AS booking_payment_status,
          b.total_amount,
          b.expires_at,
          p.payment_id,
          p.amount,
          p.payment_status,
          p.payment_method
       FROM bookings b
       JOIN payments p
         ON p.booking_id = b.booking_id
       WHERE b.booking_id = $1
         AND p.payment_method = 'at_counter'
       FOR UPDATE OF b, p`,
      [bookingId]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return sendError(res, 404, "Counter payment not found");
    }

    if (result.rows.length !== 1) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Multiple counter payments found");
    }

    const payment = result.rows[0];

    // Only pending and unpaid Bookings can be confirmed.
    if (
      payment.booking_status !== "pending" ||
      payment.booking_payment_status !== "unpaid" ||
      payment.payment_status !== "pending"
    ) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Booking is not payable");
    }

    // Reject expired Bookings.
    const expiryResult = await client.query(
      `SELECT clock_timestamp() >= $1::timestamptz AS expired`,
      [payment.expires_at]
    );

    if (!payment.expires_at || expiryResult.rows[0].expired) {
      await client.query("ROLLBACK");
      return sendError(res, 409, "Booking has expired");
    }

    // Validate the received amount against stored prices.
    const expectedAmount = toCents(payment.total_amount);

    if (
      toCents(receivedAmount) !== expectedAmount ||
      toCents(payment.amount) !== expectedAmount
    ) {
      await client.query("ROLLBACK");
      return sendError(res, 400, "Payment amount does not match");
    }

    // Generate a unique counter-payment transaction reference.
    transactionCode =
      `COUNTER-${randomBytes(16).toString("hex").toUpperCase()}`;

    // Confirm the Payment.
    await client.query(
      `UPDATE payments
       SET payment_status = 'success',
           transaction_code = $1,
           paid_at = NOW()
       WHERE payment_id = $2`,
      [transactionCode, payment.payment_id]
    );

    // Confirm the Booking.
    await client.query(
      `UPDATE bookings
       SET status = 'confirmed',
           payment_status = 'paid',
           updated_at = NOW()
       WHERE booking_id = $1`,
      [bookingId]
    );

    // Consume claimed Loyalty milestones.
    await client.query(
      `UPDATE loyalty_discount_claims
       SET status = 'consumed',
           consumed_at = NOW()
       WHERE booking_id = $1
         AND status = 'claimed'`,
      [bookingId]
    );

    // Reuse existing ticket generation.
    issuedTickets = await issueTickets(client, bookingId);

    await client.query("COMMIT");

  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Counter payment rollback failed:", rollbackError);
      }
    }

    console.error("Counter payment confirmation failed:", error);

    return sendError(res, 500, "Counter payment confirmation failed");
  } finally {
    if (client) {
      client.release();
    }
  }

  // Send tickets only after successful payment confirmation.
  let emailSent = false;

  try {
    await sendBookingTicketsEmail(bookingId);
    emailSent = true;
  } catch (emailError) {
    console.error(
      "Counter payment confirmed, but ticket email failed:",
      bookingId,
      emailError
    );
  }

  return res.json({
    success: true,
    message: "Counter payment confirmed successfully",
    data: {
      id: bookingId,
      status: "confirmed",
      paymentStatus: "paid",
      transactionCode,
      ticketsIssued: issuedTickets.length,
      emailSent,
    },
  });
}

// Automatically cancel expired unpaid counter bookings.
export async function cleanupExpiredCounterBookings() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock expired unpaid counter bookings and their payments.
    const result = await client.query(`
      SELECT
        b.booking_id,
        p.payment_id
      FROM bookings b
      JOIN payments p
        ON p.booking_id = b.booking_id
      WHERE b.status = 'pending'
        AND b.payment_status = 'unpaid'
        AND p.payment_method = 'at_counter'
        AND p.payment_status = 'pending'
        AND b.expires_at <= clock_timestamp()
      ORDER BY b.booking_id
      FOR UPDATE OF b, p SKIP LOCKED
    `);

    for (const booking of result.rows) {
      // Cancel the expired booking.
      await client.query(
        `UPDATE bookings
         SET status = 'cancelled',
             payment_status = 'failed',
             updated_at = NOW()
         WHERE booking_id = $1`,
        [booking.booking_id]
      );

      // Mark the unpaid counter payment as failed.
      await client.query(
        `UPDATE payments
         SET payment_status = 'failed'
         WHERE payment_id = $1`,
        [booking.payment_id]
      );

      // Reuse existing seat and loyalty release functionality.
      await releaseBookingResources(
        client,
        booking.booking_id
      );
    }

    await client.query("COMMIT");

    if (result.rowCount > 0) {
      console.log(
        `Expired counter bookings cleaned up: ${result.rowCount}`
      );
    }
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Counter booking cleanup error:", error);
  } finally {
    client.release();
  }
}
