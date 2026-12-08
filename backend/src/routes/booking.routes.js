import express from "express";
import {
  createBooking,
  cancelBooking,
  cancelCustomerBooking,
} from "../controllers/booking.controller.js";
import { confirmCounterPayment } from "../controllers/counterPayment.controller.js";
import { getBookings } from "../controllers/adminBooking.controller.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = express.Router();

// Get bookings - Staff and Admin only.
router.get("/", requireRole("staff", "admin"), getBookings);

// Create a booking from an active reservation.
router.post("/", createBooking);

// Confirm counter payments - Staff and Admin only.
router.post(
  "/:id/confirm",
  requireRole("staff", "admin"),
  confirmCounterPayment
);

// Cancel a booking - Staff and Admin only.
router.patch(
  "/:id/cancel",
  requireRole("staff", "admin"),
  cancelBooking
);

// Cancel a pending and unpaid booking - Registered customers only.
router.patch(
  "/:id/customer-cancel",
  requireRole("customer"),
  cancelCustomerBooking
);

export default router;