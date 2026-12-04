import pool from "../config/database.js";

// Get all pricing policies
export const getAllPricingPolicies = async () => {
  const result = await pool.query(`
    SELECT
      p.policy_id,
      p.name,
      p.description,
      p.adjustment_type,
      p.adjustment_percentage,
      p.scope,
      p.theater_id,
      t.name AS theater_name,
      p.conditions,
      p.priority,
      p.start_date,
      p.end_date,
      p.is_active,
      p.created_at,
      p.updated_at
    FROM pricing_policies p
    LEFT JOIN theaters t ON p.theater_id = t.theater_id
    ORDER BY p.priority DESC, p.created_at DESC
  `);

  return result.rows;
};

// Create a pricing policy
export const createPricingPolicy = async (policy) => {
  const {
    name,
    description,
    adjustment_type,
    adjustment_percentage,
    scope,
    theater_id,
    conditions = {},
    priority = 1,
    start_date,
    end_date,
    is_active = true,
  } = policy;

  const result = await pool.query(
    `
      INSERT INTO pricing_policies (
        name,
        description,
        adjustment_type,
        adjustment_percentage,
        scope,
        theater_id,
        conditions,
        priority,
        start_date,
        end_date,
        is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `,
    [
      name,
      description || null,
      adjustment_type,
      adjustment_percentage,
      scope,
      scope === "specific_theater" ? theater_id : null,
      JSON.stringify(conditions),
      priority,
      start_date || null,
      end_date || null,
      is_active,
    ]
  );

  return result.rows[0];
};

// Update a pricing policy
export const updatePricingPolicy = async (policyId, policy) => {
  const {
    name,
    description,
    adjustment_type,
    adjustment_percentage,
    scope,
    theater_id,
    conditions = {},
    priority = 1,
    start_date,
    end_date,
    is_active = true,
  } = policy;

  const result = await pool.query(
    `
      UPDATE pricing_policies
      SET
        name = $1,
        description = $2,
        adjustment_type = $3,
        adjustment_percentage = $4,
        scope = $5,
        theater_id = $6,
        conditions = $7,
        priority = $8,
        start_date = $9,
        end_date = $10,
        is_active = $11,
        updated_at = NOW()
      WHERE policy_id = $12
      RETURNING *
    `,
    [
      name,
      description || null,
      adjustment_type,
      adjustment_percentage,
      scope,
      scope === "specific_theater" ? theater_id : null,
      JSON.stringify(conditions),
      priority,
      start_date || null,
      end_date || null,
      is_active,
      policyId,
    ]
  );

  return result.rows[0] || null;
};

// Activate or deactivate a pricing policy
export const updatePricingPolicyStatus = async (policyId, isActive) => {
  const result = await pool.query(
    `
      UPDATE pricing_policies
      SET is_active = $1, updated_at = NOW()
      WHERE policy_id = $2
      RETURNING *
    `,
    [isActive, policyId]
  );

  return result.rows[0] || null;
};

// Delete a pricing policy
export const deletePricingPolicy = async (policyId) => {
  const result = await pool.query(
    `
      DELETE FROM pricing_policies
      WHERE policy_id = $1
      RETURNING policy_id
    `,
    [policyId]
  );

  return result.rows[0] || null;
};
