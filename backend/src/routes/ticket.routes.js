
import express from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  getMyTickets,
  getTicketHistory,
  getLoyaltyProgress,
} from "../controllers/ticket.controller.js";

const router = express.Router();

// All ticket routes require authentication
router.use(requireAuth);

router.get("/my-tickets", getMyTickets);
router.get("/history", getTicketHistory);
router.get("/loyalty", getLoyaltyProgress);

export default router;
