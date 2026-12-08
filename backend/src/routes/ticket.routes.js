
import express from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import {
  getMyTickets,
  getMyPendingBookings,
  getTicketHistory,
  getLoyaltyProgress,
  validateTicket,
  getValidatedTicketsToday,
} from "../controllers/ticket.controller.js";

const router = express.Router();

// All ticket routes require authentication
router.use(requireAuth);

router.get("/my-tickets", requireRole("customer"),getMyTickets);
router.get("/pending-bookings", requireRole("customer"), getMyPendingBookings);
router.get("/history", getTicketHistory);
router.get("/loyalty", getLoyaltyProgress);

// Validate tickets - Staff and Admin only
router.post("/validate", requireRole("staff", "admin"), validateTicket);

// Get today's validated ticket count - Staff and Admin only
router.get(
  "/validated-today",
  requireRole("staff", "admin"),
  getValidatedTicketsToday
);

export default router;
