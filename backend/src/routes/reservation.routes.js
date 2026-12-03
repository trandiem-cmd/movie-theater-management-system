import express from "express";
import {
  createReservation,
  getReservation,
  cancelReservation,
  updateReservation,
  getReservations,
} from "../controllers/reservation.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = express.Router();

// Guests and signed-in customers can create reservations.
router.post("/", createReservation);

// Signed-in customers can also use this route.
router.post("/registered", requireAuth, createReservation);

// Retrieve all reservations for authorized staff and admins.
router.get("/", requireRole("staff", "admin"), getReservations);

// Update the seats held by an existing reservation.
router.put("/:id", updateReservation);

// Retrieve reservation details
router.get("/:id", getReservation);

// Cancel a reservation
router.delete("/:id", cancelReservation);

export default router;