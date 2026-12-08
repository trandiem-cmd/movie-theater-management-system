
import pool from "../config/database.js";
import { sendEmail } from "../config/email.js";
import QRCode from "qrcode";

// Escape database values before inserting them into HTML.
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });
}

function formatDateTime(value) {
  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "full",
    timeStyle: "short",
  });
}

// Send all e-tickets belonging to one successfully paid Booking.
export async function sendBookingTicketsEmail(bookingId) {
  const numericBookingId = Number(bookingId);

  if (
    !Number.isSafeInteger(numericBookingId) ||
    numericBookingId <= 0
  ) {
    throw new Error("INVALID_BOOKING_ID");
  }

  const client = await pool.connect();
  let lockAcquired = false;

  try {
    // Prevent concurrent email sending for the same Booking.
    // The lock is held on this database connection until released.
    await client.query(
      "SELECT pg_advisory_lock($1, $2)",
      [73121, numericBookingId]
    );

    lockAcquired = true;

    // Get Booking, recipient, movie, room, showtime and tickets.
    const result = await client.query(
      `SELECT
          b.booking_id,
          b.booking_code,
          b.total_amount,
          b.status AS booking_status,
          b.payment_status AS booking_payment_status,

          r.customer_email,
          r.user_id,

          m.title AS movie_title,

          s.start_time,
          s.end_time,

          rm.name AS room_name,

          t.ticket_id,
          t.ticket_code,

          st.row_number,
          st.seat_number,

          ws.space_number

       FROM bookings b

       JOIN reservations r
         ON r.reservation_id = b.reservation_id

       JOIN showtimes s
         ON s.showtime_id = r.showtime_id

       JOIN movies m
         ON m.movie_id = s.movie_id

       JOIN rooms rm
         ON rm.room_id = s.room_id

       JOIN tickets t
         ON t.booking_id = b.booking_id

       JOIN showtime_seat_allocations a
         ON a.allocation_id = t.allocation_id
        AND a.booking_id = t.booking_id

       LEFT JOIN seats st
         ON st.seat_id = a.seat_id

       LEFT JOIN wheelchair_spaces ws
         ON ws.wheelchair_space_id = a.wheelchair_space_id

       WHERE b.booking_id = $1

       ORDER BY t.ticket_id`,
      [numericBookingId]
    );

    const tickets = result.rows;

    if (tickets.length === 0) {
      throw new Error("BOOKING_TICKETS_NOT_FOUND");
    }

    const booking = tickets[0];
    const isRegisteredCustomer = booking.user_id !== null;

    // Only send tickets after payment has been confirmed.
    if (
      booking.booking_status !== "confirmed" ||
      booking.booking_payment_status !== "paid"
    ) {
      throw new Error("BOOKING_NOT_PAID");
    }

    if (!booking.customer_email) {
      throw new Error("CUSTOMER_EMAIL_NOT_FOUND");
    }

    // Create delivery record if it does not exist.
    await client.query(
      `INSERT INTO ticket_email_deliveries (
          booking_id,
          recipient_email,
          status,
          attempts
       )
       VALUES ($1, $2, 'pending', 0)
       ON CONFLICT (booking_id) DO NOTHING`,
      [
        numericBookingId,
        booking.customer_email,
      ]
    );

    // Check whether this Booking's email was already sent.
    const deliveryResult = await client.query(
      `SELECT status
       FROM ticket_email_deliveries
       WHERE booking_id = $1`,
      [numericBookingId]
    );

    if (deliveryResult.rows[0]?.status === "sent") {
      return {
        success: true,
        alreadySent: true,
      };
    }

    // Mark this attempt as pending before contacting SMTP.
    await client.query(
      `UPDATE ticket_email_deliveries
       SET recipient_email = $1,
           status = 'pending',
           attempts = attempts + 1,
           last_error = NULL,
           updated_at = NOW()
       WHERE booking_id = $2`,
      [
        booking.customer_email,
        numericBookingId,
      ]
    );

    const attachments = [];
    const ticketCards = [];

    for (const ticket of tickets) {
      // Generate QR directly from the existing ticket code.
      const qrImage = await QRCode.toBuffer(
        ticket.ticket_code,
        {
          type: "png",
          width: 300,
          margin: 2,
          errorCorrectionLevel: "H",
        }
      );

      const cid = `ticket-${ticket.ticket_id}@rio-cinema`;

      attachments.push({
        filename: `ticket-${ticket.ticket_id}.png`,
        content: qrImage,
        contentType: "image/png",
        cid,
      });

      const seatLabel =
        ticket.seat_number !== null
          ? `Row ${ticket.row_number}, Seat ${ticket.seat_number}`
          : `Wheelchair Space ${ticket.space_number}`;

      ticketCards.push(`
        <div style="
          border: 1px solid #d6b66b;
          border-radius: 12px;
          padding: 22px;
          margin: 24px 0;
          text-align: center;
          background: #ffffff;
          color: #222222;
        ">
          <h3 style="color: #9a762c;">
            RIO CINEMA E-TICKET
          </h3>

          <p>
            <strong>Ticket Code:</strong>
            ${escapeHtml(ticket.ticket_code)}
          </p>

          <p>
            <strong>Seat:</strong>
            ${escapeHtml(seatLabel)}
          </p>

          <img
            src="cid:${cid}"
            alt="QR code for ${escapeHtml(ticket.ticket_code)}"
            width="200"
            height="200"
            style="display: block; margin: 16px auto;"
          />

          <p style="font-size: 12px; color: #777777;">
            Please present this QR code at the cinema entrance.
          </p>
        </div>
      `);
    }

    const showtimeText = formatDateTime(booking.start_time);

    const html = `
      <!DOCTYPE html>
      <html>
        <body style="
          margin: 0;
          padding: 24px;
          background: #f3f3f3;
          font-family: Arial, sans-serif;
          color: #222222;
        ">
          <div style="
            max-width: 650px;
            margin: 0 auto;
            background: #ffffff;
            border-radius: 12px;
            overflow: hidden;
          ">
            <div style="
              background: #171717;
              color: #d6b66b;
              padding: 28px;
              text-align: center;
            ">
              <h1 style="margin: 0;">RIO CINEMA</h1>
              <p>Your movie tickets are ready!</p>
            </div>

            <div style="padding: 28px;">
              <h2>Booking Confirmed</h2>

              <p>
                Thank you for your purchase.
                Your payment was successful.
              </p>

              <h3>Booking Information</h3>

              <p>
                <strong>Booking Code:</strong>
                ${escapeHtml(booking.booking_code)}
              </p>

              <p>
                <strong>Movie:</strong>
                ${escapeHtml(booking.movie_title)}
              </p>

              <p>
                <strong>Showtime:</strong>
                ${escapeHtml(showtimeText)}
              </p>

              <p>
                <strong>Room:</strong>
                ${escapeHtml(booking.room_name)}
              </p>

              <p>
                <strong>Total:</strong>
                €${Number(booking.total_amount).toFixed(2)}
              </p>

              <h3>Your E-Tickets</h3>

              ${ticketCards.join("")}

              <p>
                Please keep this email and present the
                corresponding QR code for each ticket
                when entering the cinema.
              </p>

              <p>
  Need help with your booking?
</p>

<p>
  ${
    isRegisteredCustomer
      ? "You can cancel pending, unpaid bookings through your My Tickets page. For paid bookings or other changes, please contact our cinema staff for assistance."
      : "Guest bookings cannot be cancelled online. Please contact our cinema staff if you need to cancel or make changes to your booking."
  }
</p>

<p>Enjoy your movie!</p>

<strong>RIO Cinema Team</strong>
            </div>
          </div>
        </body>
      </html>
    `;

    // Send one email containing all ticket QR codes.
    await sendEmail({
      to: booking.customer_email,
      subject: `Your RIO Cinema Tickets - ${booking.booking_code}`,
      html,
      attachments,
    });

    // Mark delivery successful.
    await client.query(
      `UPDATE ticket_email_deliveries
       SET status = 'sent',
           sent_at = NOW(),
           last_error = NULL,
           updated_at = NOW()
       WHERE booking_id = $1`,
      [numericBookingId]
    );

    console.log(
      "Ticket email sent:",
      booking.customer_email,
      "Booking:",
      numericBookingId,
      "Tickets:",
      tickets.length
    );

    return {
      success: true,
      ticketCount: tickets.length,
    };
  } catch (error) {
    console.error(
      "Ticket email sending failed:",
      numericBookingId,
      error
    );

    // Record the failure so the email can be retried later.
    try {
      await client.query(
        `UPDATE ticket_email_deliveries
         SET status = 'failed',
             last_error = $1,
             updated_at = NOW()
         WHERE booking_id = $2
           AND status <> 'sent'`,
        [
          String(error.message || error).slice(0, 5000),
          numericBookingId,
        ]
      );
    } catch (dbError) {
      console.error(
        "Unable to update ticket email delivery status:",
        dbError
      );
    }

    throw error;
  } finally {
    // Always release the advisory lock before returning the connection.
    if (lockAcquired) {
      try {
        await client.query(
          "SELECT pg_advisory_unlock($1, $2)",
          [73121, numericBookingId]
        );
      } catch (unlockError) {
        console.error(
          "Unable to release ticket email advisory lock:",
          unlockError
        );
      }
    }

    client.release();
  }
}
