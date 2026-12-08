
import pool from "../config/database.js";
import stripe from "../config/stripe.js";
import { releaseBookingResources } from "./payment.controller.js";

let isProcessing = false;

// Check and release expired online bookings.
export async function processExpiredOnlineBookings() {
  // Prevent overlapping executions in the same Node.js process.
  if (isProcessing) {
    return;
  }

  isProcessing = true;

  try {
    // Only select expired online bookings that are still unpaid.
    const result = await pool.query(
      `SELECT
          b.booking_id,
          p.payment_id,
          p.stripe_session_id
       FROM bookings b
       JOIN payments p
         ON p.booking_id = b.booking_id
       WHERE b.status = 'pending'
         AND b.payment_status = 'unpaid'
         AND b.expires_at IS NOT NULL
         AND b.expires_at <= NOW()
         AND p.payment_method = 'online'
         AND p.payment_status = 'pending'
         AND p.stripe_session_id IS NOT NULL
       ORDER BY b.expires_at ASC
       LIMIT 50`
    );

    for (const booking of result.rows) {
      try {
        // Check the actual Stripe Checkout Session status.
        let session = await stripe.checkout.sessions.retrieve(
          booking.stripe_session_id
        );

        // If still open, expire it before releasing the seats.
        if (session.status === "open") {
          try {
            await stripe.checkout.sessions.expire(
              booking.stripe_session_id
            );
          } catch (expireError) {
            // The session may have completed while we were expiring it.
            console.warn(
              "Could not expire Stripe session:",
              booking.stripe_session_id,
              expireError.message
            );
          }

          // Retrieve again to confirm its latest status.
          session = await stripe.checkout.sessions.retrieve(
            booking.stripe_session_id
          );
        }

        // Never release seats if Checkout is completed or still open.
        if (session.status !== "expired") {
          continue;
        }

        const client = await pool.connect();

        try {
          await client.query("BEGIN");

          // Lock and recheck Booking and Payment before updating.
          const currentResult = await client.query(
            `SELECT
                b.booking_id,
                b.status AS booking_status,
                b.payment_status AS booking_payment_status,
                b.expires_at,
                p.payment_id,
                p.payment_status,
                p.stripe_session_id
             FROM bookings b
             JOIN payments p
               ON p.booking_id = b.booking_id
             WHERE b.booking_id = $1
               AND p.payment_id = $2
               AND p.payment_method = 'online'
             FOR UPDATE OF b, p`,
            [booking.booking_id, booking.payment_id]
          );

          if (currentResult.rows.length === 0) {
            await client.query("ROLLBACK");
            continue;
          }

          const current = currentResult.rows[0];

          // Another process or the webhook may already have handled it.
          if (
            current.booking_status !== "pending" ||
            current.booking_payment_status !== "unpaid" ||
            current.payment_status !== "pending" ||
            !current.expires_at ||
            new Date(current.expires_at) > new Date() ||
            current.stripe_session_id !== booking.stripe_session_id
          ) {
            await client.query("ROLLBACK");
            continue;
          }

          // Mark Payment as failed.
          await client.query(
            `UPDATE payments
             SET payment_status = 'failed'
             WHERE payment_id = $1
               AND payment_status = 'pending'`,
            [current.payment_id]
          );

          // Cancel the expired Booking.
          await client.query(
            `UPDATE bookings
             SET status = 'cancelled',
                 payment_status = 'failed',
                 updated_at = NOW()
             WHERE booking_id = $1
               AND status = 'pending'
               AND payment_status = 'unpaid'`,
            [current.booking_id]
          );

          // Release booked seats and claimed loyalty discounts.
          await releaseBookingResources(
            client,
            current.booking_id
          );

          await client.query("COMMIT");

          console.log(
            "Expired online booking cancelled:",
            current.booking_id
          );
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally {
          client.release();
        }
      } catch (error) {
        // One booking failure must not stop processing other bookings.
        console.error(
          "Booking expiry processing failed:",
          booking.booking_id,
          error
        );
      }
    }
  } catch (error) {
    console.error("Booking expiry worker error:", error);
  } finally {
    isProcessing = false;
  }
}
