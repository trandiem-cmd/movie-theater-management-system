import express from "express";
import { getCounterPayments } from "../controllers/counterPayment.controller.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = express.Router();

// Retrieve counter payments - Staff and Admin only.
router.get("/", requireRole("staff", "admin"), getCounterPayments);

export default router;