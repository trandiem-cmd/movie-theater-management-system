
import express from "express";
import {
  createCorporateBooking,
  getMyCorporateBookings,
} from "../controllers/corporateBooking.controller.js";

const router = express.Router();

// Corporate Booking-specific authentication.
function requireCorporateBookingAuth(req, res, next) {
  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      message:
        "Please log in or register an account to submit a corporate booking request.",
    });
  }

  next();
}

router.post("/", requireCorporateBookingAuth, createCorporateBooking);
router.get("/my", requireCorporateBookingAuth, getMyCorporateBookings);

export default router;
