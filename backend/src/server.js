
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";

import pool from "./config/database.js";
import authRoutes from "./routes/auth.routes.js";
import movieRoutes from "./routes/movie.routes.js";
import adminRoutes from "./routes/admin.routes.js";

import seatRoutes from "./routes/seat.routes.js";
import locationRoutes from "./routes/location.routes.js";


import { getShowtimeSeats } from "./controllers/seat.controller.js";
import reservationRoutes from "./routes/reservation.routes.js";
import pricingRoutes from "./routes/pricing.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import { cleanupExpiredReservations } from "./scripts/reservationCleanup.js";
import counterPaymentRoutes from "./routes/counterPayment.routes.js";
import { cleanupExpiredCounterBookings } from "./controllers/counterPayment.controller.js";
import ticketRoutes from "./routes/ticket.routes.js";
import corporateBookingRoutes from "./routes/corporateBooking.routes.js";
import { processExpiredOnlineBookings } from "./controllers/bookingExpiry.controller.js";
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Trust Azure's reverse proxy in production.
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// CORS configuration
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://rio-theater-frontend-aqg4hmbje5b4bagb.switzerlandnorth-01.azurewebsites.net",
    ],
    credentials: true,
  })
);



// Request logger
app.use((req, _res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// Stripe webhook MUST be registered before express.json()
app.use(
  "/api/stripe",
  express.raw({ type: "application/json" }),
  paymentRoutes
);

// Parse JSON request bodies
app.use(express.json());

// PostgreSQL session store
const PgSession = connectPgSimple(session);

const sessionStore = new PgSession({
  pool,
  tableName: "user_sessions",
  createTableIfMissing: true,
});

// Session configuration
if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET is missing from environment variables");
}

app.use(
  session({
    store: sessionStore,
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000,
    },
  })
);

// API welcome
app.get("/api", (_req, res) => {
  res.json("Hello from API");
});

// Database health check
app.get("/api/health", async (_req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      success: true,
      message: "Backend and database are connected",
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error("Health check error:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
    });
  }
});

// API routes
app.use("/api/movies", movieRoutes);

// Corporate Booking
app.use("/api/corporate-bookings", corporateBookingRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);


// Seat Management
app.use("/api/rooms", seatRoutes);
app.get("/api/showtimes/:id/seats", getShowtimeSeats);


app.use('/api/theaters', locationRoutes);

// Reservation Management
app.use("/api/reservations", reservationRoutes);

// Pricing Management
app.use("/api/pricing", pricingRoutes);

// Booking
app.use("/api/bookings", bookingRoutes);

// Payment
app.use("/api/payments", paymentRoutes);

// Counter Payment Management
app.use("/api/payments/counter", counterPaymentRoutes);

// My Tickets
app.use("/api/tickets", ticketRoutes);

// Automatic expired reservation and counter booking cleanup
let cleanupRunning = false;

async function runReservationCleanup() {
  if (cleanupRunning) return;

  cleanupRunning = true;

  try {
    await cleanupExpiredReservations();
    await cleanupExpiredCounterBookings();
    await processExpiredOnlineBookings();
  } catch (error) {
    console.error("Automatic cleanup failed:", error);
  } finally {
    cleanupRunning = false;
  }
}

// Start server - keep this last
app.listen(PORT, () => {
  console.log(`RIO Cinema API listening at http://localhost:${PORT}`);

  // Clean up expired reservations on startup.
  runReservationCleanup();

  // Repeat cleanup every 60 seconds.
  setInterval(runReservationCleanup, 60 * 1000);
});
