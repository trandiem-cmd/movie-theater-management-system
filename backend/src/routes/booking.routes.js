import express from "express";
import { createBooking } from "../controllers/booking.controller.js";
import { confirmCounterPayment } from "../controllers/counterPayment.controller.js";
import { getBookings } from "../controllers/adminBooking.controller.js";
import { requireRole } from "../middleware/role.middleware.js";


const router = express.Router();

// Get confirmed bookings - Staff and Admin only.
router.get("/", requireRole("staff", "admin"), getBookings);

// Create a Booking from an active Reservation.
router.post("/", createBooking);

// Confirm counter payments - Staff and Admin only.
router.post(
  "/:id/confirm",
  requireRole("staff", "admin"),
  confirmCounterPayment
);

export default router;
