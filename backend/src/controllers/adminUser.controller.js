import bcrypt from "bcrypt";
import pool from "../config/database.js";
import { validateRegister } from "../validators/auth.validator.js";

// GET /api/admin/users
// Return staff accounts only.
export async function getAdminStaff(req, res) {
  try {
    const result = await pool.query(
      `SELECT
        user_id,
        full_name,
        email,
        phone,
        date_of_birth,
        role,
        status,
        created_at,
        updated_at
       FROM users
       WHERE role = 'staff'
       ORDER BY created_at DESC`
    );

    return res.status(200).json({
      success: true,
      users: result.rows,
    });
  } catch (error) {
    console.error("Get admin staff error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve staff accounts",
    });
  }
}

// POST /api/admin/users
// Create a new staff account.
export async function createAdminStaff(req, res) {
  const validation = validateRegister(req.body);

  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  try {
    const {
      full_name,
      email,
      password,
      phone,
      date_of_birth,
    } = validation.value;

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (
        full_name,
        email,
        password_hash,
        phone,
        date_of_birth,
        role,
        status
      )
      VALUES ($1, $2, $3, $4, $5, 'staff', 'active')
      RETURNING
        user_id,
        full_name,
        email,
        phone,
        date_of_birth,
        role,
        status,
        created_at,
        updated_at`,
      [
        full_name,
        email,
        passwordHash,
        phone,
        date_of_birth,
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Staff account created successfully",
      user: result.rows[0],
    });
  } catch (error) {
    console.error("Create admin staff error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create staff account",
    });
  }
}

// PATCH /api/admin/users/:id/status
// Activate or deactivate a staff account.
export async function updateAdminStaffStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body ?? {};

  if (!/^[1-9]\d*$/.test(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid user ID",
    });
  }

  if (
    typeof status !== "string" ||
    !["active", "inactive"].includes(status.trim().toLowerCase())
  ) {
    return res.status(400).json({
      success: false,
      message: "Status must be either active or inactive",
    });
  }

  const normalizedStatus = status.trim().toLowerCase();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE users
       SET status = $1,
           updated_at = NOW()
       WHERE user_id = $2
         AND role = 'staff'
       RETURNING
         user_id,
         full_name,
         email,
         phone,
         date_of_birth,
         role,
         status,
         created_at,
         updated_at`,
      [normalizedStatus, id]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Staff account not found",
      });
    }

    // Revoke existing sessions when a staff account is deactivated.
    if (normalizedStatus === "inactive") {
      await client.query(
        `DELETE FROM user_sessions
         WHERE sess->'user'->>'user_id' = $1`,
        [id]
      );
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Staff account ${normalizedStatus} successfully`,
      user: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Update staff status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update staff status",
    });
  } finally {
    client.release();
  }
}
