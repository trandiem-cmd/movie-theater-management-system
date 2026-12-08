
import express from "express";
import {
  handleStripeWebhook,verifyCheckoutSession,resumeOnlinePayment,
} from "../controllers/payment.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
const router = express.Router();

router.post("/webhook", handleStripeWebhook);
router.get("/verify-session", verifyCheckoutSession);
router.post("/bookings/:bookingId/resume", requireAuth, resumeOnlinePayment);
export default router;
