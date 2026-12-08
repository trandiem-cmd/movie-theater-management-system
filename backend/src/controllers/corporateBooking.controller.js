
import pool from "../config/database.js";
import { sendEmail } from "../config/email.js";

function sendError(res, status, message) {
  return res.status(status).json({
    success: false,
    message,
  });
}

const isValidId = (value) =>
  Number.isSafeInteger(Number(value)) && Number(value) > 0;

// Convert Helsinki local date and time into a UTC timestamp.
function helsinkiDateTimeToUtc(date, time = "00:00") {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  const target = Date.UTC(year, month - 1, day, hour, minute);

  // Reject invalid calendar dates.
  const checkDate = new Date(Date.UTC(year, month - 1, day));

  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    throw new Error("Invalid preferred date");
  }

  let utcTime = target;

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  // Convert Helsinki local time into UTC.
  for (let i = 0; i < 4; i++) {
    const parts = formatter.formatToParts(new Date(utcTime));
    const values = {};

    parts.forEach((part) => {
      if (part.type !== "literal") {
        values[part.type] = Number(part.value);
      }
    });

    const representedTime = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour,
      values.minute
    );

    const difference = target - representedTime;

    if (difference === 0) break;

    utcTime += difference;
  }

  const result = new Date(utcTime);

  // Reject local times that do not exist because of the DST change.
  const finalParts = formatter.formatToParts(result);
  const finalValues = {};

  finalParts.forEach((part) => {
    if (part.type !== "literal") {
      finalValues[part.type] = Number(part.value);
    }
  });

  if (
    finalValues.year !== year ||
    finalValues.month !== month ||
    finalValues.day !== day ||
    finalValues.hour !== hour ||
    finalValues.minute !== minute
  ) {
    throw new Error(
      "This time does not exist in Helsinki because of the daylight-saving time change"
    );
  }

  return result;
}

// POST /api/corporate-bookings
export async function createCorporateBooking(req, res) {
  const userId = req.session?.user?.user_id;

  // Corporate booking requests require a logged-in customer.
  if (!userId) {
    return sendError(
      res,
      401,
      "You must sign in to submit a corporate booking request"
    );
  }

  const {
    contactName,
    companyName,
    email,
    phone,
    location,
    eventType,
    attendees,
    preferredDate,
    startTime,
    duration,
    movieId,
    showtimeId,
    message,
  } = req.body || {};

  // Validate required contact and event information.
  if (
    !contactName?.trim() ||
    !companyName?.trim() ||
    !email?.trim() ||
    !location?.trim() ||
    !eventType?.trim()
  ) {
    return sendError(res, 400, "Please complete all required fields");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return sendError(res, 400, "Please provide a valid email address");
  }

  const expectedPeople = Number(attendees);

  if (!Number.isSafeInteger(expectedPeople) || expectedPeople < 1) {
    return sendError(res, 400, "Please enter a valid number of guests");
  }

  // Validate preferred date and optional start time.
  if (
    !preferredDate ||
    !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ||
    (startTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime))
  ) {
    return sendError(
      res,
      400,
      "Please provide a valid preferred date and time"
    );
  }

  let preferredDateTime;

  try {
    preferredDateTime = helsinkiDateTimeToUtc(
      preferredDate,
      startTime || "00:00"
    );
  } catch (error) {
    return sendError(res, 400, error.message);
  }

  const selectedMovieId = movieId ? Number(movieId) : null;
  const selectedShowtimeId = showtimeId ? Number(showtimeId) : null;

  if (selectedMovieId !== null && !isValidId(selectedMovieId)) {
    return sendError(res, 400, "Invalid movie selection");
  }

  if (selectedShowtimeId !== null && !isValidId(selectedShowtimeId)) {
    return sendError(res, 400, "Invalid showtime selection");
  }

  if (selectedShowtimeId && !selectedMovieId) {
    return sendError(
      res,
      400,
      "Select a movie before selecting a showtime"
    );
  }

  try {
    // Find the active cinema using the selected city.
    const theaterResult = await pool.query(
      `SELECT theater_id
       FROM theaters
       WHERE LOWER(city) = LOWER($1)
         AND status = 'active'
       ORDER BY theater_id
       LIMIT 1`,
      [location.trim()]
    );

    if (theaterResult.rows.length === 0) {
      return sendError(res, 404, "Selected cinema was not found");
    }

    const theaterId = theaterResult.rows[0].theater_id;

    // Check that the selected movie exists.
    if (selectedMovieId) {
      const movieResult = await pool.query(
        `SELECT movie_id
         FROM movies
         WHERE movie_id = $1`,
        [selectedMovieId]
      );

      if (movieResult.rows.length === 0) {
        return sendError(res, 404, "Selected movie was not found");
      }
    }

    let roomId = null;

    // Verify the selected showtime and automatically find its room.
    if (selectedShowtimeId) {
      const showtimeResult = await pool.query(
        `SELECT
           s.showtime_id,
           s.movie_id,
           s.room_id,
           s.start_time,
           r.theater_id
         FROM showtimes s
         JOIN rooms r ON r.room_id = s.room_id
         WHERE s.showtime_id = $1
           AND s.status = 'scheduled'
           AND r.status = 'active'
           AND r.theater_id = $2
           AND s.movie_id = $3
           AND s.start_time > NOW()`,
        [selectedShowtimeId, theaterId, selectedMovieId]
      );

      if (showtimeResult.rows.length === 0) {
        return sendError(
          res,
          400,
          "The selected showtime is not available at this cinema for the selected movie"
        );
      }

      roomId = showtimeResult.rows[0].room_id;
    }

    // Save the corporate booking request.
    const result = await pool.query(
      `INSERT INTO corporate_bookings (
         user_id,
         contact_name,
         contact_phone,
         contact_email,
         organization_name,
         theater_id,
         room_id,
         movie_id,
         showtime_id,
         expected_people,
         preferred_start_time,
         event_type,
         duration,
         message,
         status
       )
       VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         $8, $9, $10, $11, $12, $13, $14, 'pending'
       )
       RETURNING *`,
      [
        userId,
        contactName.trim(),
        phone?.trim() || null,
        normalizedEmail,
        companyName.trim(),
        theaterId,
        roomId,
        selectedMovieId,
        selectedShowtimeId,
        expectedPeople,
        preferredDateTime.toISOString(),
        eventType.trim(),
        duration?.trim() || null,
        message?.trim() || null,
      ]
    );

    const booking = result.rows[0];

    return res.status(201).json({
      success: true,
      message: "Corporate booking request submitted successfully",
      data: booking,
    });
  } catch (error) {
    console.error("Corporate booking submission failed:", error);

    return sendError(
      res,
      500,
      "Failed to submit corporate booking request"
    );
  }
}

// GET /api/corporate-bookings/my
export async function getMyCorporateBookings(req, res) {
  const userId = req.session?.user?.user_id;

  if (!userId) {
    return sendError(
      res,
      401,
      "You must sign in to view your requests"
    );
  }

  try {
    const result = await pool.query(
      `SELECT
         cb.*,
         t.name AS theater_name,
         t.city AS theater_city,
         m.title AS movie_title,
         r.name AS room_name
       FROM corporate_bookings cb
       JOIN theaters t ON t.theater_id = cb.theater_id
       LEFT JOIN movies m ON m.movie_id = cb.movie_id
       LEFT JOIN rooms r ON r.room_id = cb.room_id
       WHERE cb.user_id = $1
       ORDER BY cb.created_at DESC`,
      [userId]
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Failed to retrieve corporate bookings:", error);

    return sendError(
      res,
      500,
      "Failed to load your corporate booking requests"
    );
  }
}


// GET /api/admin/corporate-bookings
export async function getAdminCorporateBookings(req, res) {
  try {
    const result = await pool.query(`
      SELECT
        cb.*,
        t.name AS theater_name,
        t.city AS theater_city,
        r.name AS room_name,
        m.title AS movie_title,
        s.start_time AS showtime_start_time,
        s.end_time AS showtime_end_time,
        u.full_name AS customer_name,
        u.email AS account_email
      FROM corporate_bookings cb
      JOIN theaters t
        ON t.theater_id = cb.theater_id
      LEFT JOIN rooms r
        ON r.room_id = cb.room_id
      LEFT JOIN movies m
        ON m.movie_id = cb.movie_id
      LEFT JOIN showtimes s
        ON s.showtime_id = cb.showtime_id
      LEFT JOIN users u
        ON u.user_id = cb.user_id
      ORDER BY cb.created_at DESC, cb.corporate_booking_id DESC
    `);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get admin corporate bookings error:", error);

    return sendError(
      res,
      500,
      "Failed to load corporate booking requests"
    );
  }
}

// PATCH /api/admin/corporate-bookings/:id
export async function updateAdminCorporateBooking(req, res) {
  const bookingId = Number(req.params.id);

  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    return sendError(res, 400, "Invalid corporate booking request ID");
  }

  const { status } = req.body || {};

  const allowedStatuses = ["pending", "approved", "rejected"];

  if (!allowedStatuses.includes(status)) {
    return sendError(res, 400, "Invalid corporate booking status");
  }

  try {
    const result = await pool.query(
      `UPDATE corporate_bookings
       SET status = $2,
           updated_at = NOW()
       WHERE corporate_booking_id = $1
       RETURNING *`,
      [bookingId, status]
    );

    if (result.rows.length === 0) {
      return sendError(res, 404, "Corporate booking request not found");
    }

    return res.json({
      success: true,
      message: "Corporate booking request updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update admin corporate booking error:", error);

    return sendError(
      res,
      500,
      "Failed to update corporate booking request"
    );
  }
}


// POST /api/admin/corporate-bookings/:id/email
export async function sendCorporateBookingEmail(req, res) {
  const bookingId = Number(req.params.id);
  const { subject, message } = req.body || {};

  if (!Number.isSafeInteger(bookingId) || bookingId < 1) {
    return sendError(res, 400, "Invalid corporate booking request ID");
  }

  if (
    typeof subject !== "string" ||
    !subject.trim() ||
    typeof message !== "string" ||
    !message.trim()
  ) {
    return sendError(res, 400, "Please provide an email subject and message");
  }

  if (subject.trim().length > 200 || message.trim().length > 10000) {
    return sendError(res, 400, "The email subject or message is too long");
  }

  try {
    // Get the recipient from the saved corporate booking.
    const result = await pool.query(
      `SELECT contact_email, contact_name, organization_name
       FROM corporate_bookings
       WHERE corporate_booking_id = $1`,
      [bookingId]
    );

    if (result.rows.length === 0) {
      return sendError(res, 404, "Corporate booking request not found");
    }

    const booking = result.rows[0];

    // Escape user-entered content before placing it in HTML.
    const escapeHtml = (value) =>
      value.replace(/[&<>"']/g, (character) => {
        const entities = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };

        return entities[character];
      });
 
const html = `
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>RIO Cinema</title>
    </head>

    <body style="
      margin: 0;
      padding: 0;
      background-color: #f2f2f2;
      font-family: Arial, Helvetica, sans-serif;
      color: #222222;
    ">
      <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="background-color: #f2f2f2; padding: 30px 12px;"
      >
        <tr>
          <td align="center">

            <table
              role="presentation"
              width="600"
              cellpadding="0"
              cellspacing="0"
              border="0"
              style="
                width: 100%;
                max-width: 600px;
                background-color: #ffffff;
                border-radius: 8px;
                overflow: hidden;
              "
            >

              <!-- RIO Cinema header -->
              <tr>
                <td
                  align="center"
                  style="
                    background-color: #171717;
                    padding: 38px 20px;
                  "
                >
                  <h1 style="
                    margin: 0;
                    color: #d4af37;
                    font-size: 30px;
                    font-weight: bold;
                    letter-spacing: 1px;
                  ">
                    RIO CINEMA
                  </h1>

                  <p style="
                    margin: 16px 0 0;
                    color: #d4af37;
                    font-size: 15px;
                  ">
                    Corporate Booking Enquiry
                  </p>
                </td>
              </tr>

              <!-- Email content -->
              <tr>
                <td style="padding: 38px 35px;">

                  <h2 style="
                    margin: 0 0 20px;
                    color: #222222;
                    font-size: 23px;
                  ">
                    Hello ${escapeHtml(booking.contact_name || "Customer")},
                  </h2>

                  <p style="
                    margin: 0 0 22px;
                    color: #444444;
                    font-size: 15px;
                    line-height: 1.7;
                  ">
                    Thank you for contacting RIO Cinema about your
                    corporate booking for
                    <strong>${escapeHtml(booking.organization_name || "your organization")}</strong>.
                  </p>

                  <div style="
                    background-color: #f8f8f8;
                    border-left: 4px solid #d4af37;
                    padding: 20px;
                    margin: 25px 0;
                  ">
                    <h3 style="
                      margin: 0 0 14px;
                      color: #222222;
                      font-size: 17px;
                    ">
                      Message from our team
                    </h3>

                    <div style="
                      color: #444444;
                      font-size: 15px;
                      line-height: 1.8;
                      white-space: pre-wrap;
                      word-wrap: break-word;
                    ">${escapeHtml(message.trim())}</div>
                  </div>

                  <p style="
                    margin: 25px 0 0;
                    color: #444444;
                    font-size: 15px;
                    line-height: 1.7;
                  ">
                    If you have any questions, please feel free to
                    reply to this email.
                  </p>

                  <p style="
                    margin: 30px 0 0;
                    color: #444444;
                    font-size: 15px;
                    line-height: 1.7;
                  ">
                    Kind regards,<br />
                    <strong style="color: #222222;">
                      RIO Cinema Team
                    </strong>
                  </p>

                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td
                  align="center"
                  style="
                    background-color: #171717;
                    padding: 20px;
                  "
                >
                  <p style="
                    margin: 0;
                    color: #d4af37;
                    font-size: 13px;
                  ">
                    © RIO Cinema. All rights reserved.
                  </p>
                </td>
              </tr>

            </table>

          </td>
        </tr>
      </table>
    </body>
  </html>
`;


    await sendEmail({
      to: booking.contact_email,
      subject: subject.trim(),
      html,
    });

    console.log(
      "Corporate booking email sent:",
      booking.contact_email,
      "Request:",
      bookingId
    );

    return res.json({
      success: true,
      message: "Email sent successfully",
    });
  } catch (error) {
    console.error("Corporate booking email failed:", error);

    return sendError(res, 500, "Failed to send email. Please try again.");
  }
}
