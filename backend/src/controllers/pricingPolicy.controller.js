import {
  getAllPricingPolicies,
  createPricingPolicy,
  updatePricingPolicy,
  updatePricingPolicyStatus,
  deletePricingPolicy,
} from "../services/pricingPolicy.service.js";

function validatePolicy(data) {
  const {
    name,
    adjustment_type,
    adjustment_percentage,
    scope,
    theater_id,
    priority,
    start_date,
    end_date,
  } = data;

  if (!name || !name.trim()) {
    return "Policy name is required.";
  }

  if (!["discount", "surcharge"].includes(adjustment_type)) {
    return "Adjustment type must be discount or surcharge.";
  }

  const percentage = Number(adjustment_percentage);

  if (
    !Number.isFinite(percentage) ||
    percentage < 0 ||
    percentage > 100
  ) {
    return "Adjustment percentage must be between 0 and 100.";
  }

  if (!["all_theaters", "specific_theater"].includes(scope)) {
    return "Invalid policy scope.";
  }

  if (scope === "specific_theater" && !theater_id) {
    return "Please select a theater.";
  }

  if (
    priority !== undefined &&
    (!Number.isInteger(Number(priority)) || Number(priority) < 1)
  ) {
    return "Priority must be a positive integer.";
  }

  if (start_date && end_date && new Date(end_date) <= new Date(start_date)) {
    return "End date must be later than start date.";
  }

  return null;
}

// GET /api/admin/pricing-policies
export const getPricingPoliciesController = async (req, res) => {
  try {
    const policies = await getAllPricingPolicies();

    return res.status(200).json({
      success: true,
      data: policies,
    });
  } catch (error) {
    console.error("Get pricing policies error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load pricing policies.",
    });
  }
};

// POST /api/admin/pricing-policies
export const createPricingPolicyController = async (req, res) => {
  try {
    const validationError = validatePolicy(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const policy = await createPricingPolicy(req.body);

    return res.status(201).json({
      success: true,
      message: "Pricing policy created successfully.",
      data: policy,
    });
  } catch (error) {
    console.error("Create pricing policy error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create pricing policy.",
    });
  }
};

// PUT /api/admin/pricing-policies/:id
export const updatePricingPolicyController = async (req, res) => {
  try {
    const policyId = Number(req.params.id);

    if (!Number.isInteger(policyId) || policyId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid pricing policy ID.",
      });
    }

    const validationError = validatePolicy(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const policy = await updatePricingPolicy(policyId, req.body);

    if (!policy) {
      return res.status(404).json({
        success: false,
        message: "Pricing policy not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Pricing policy updated successfully.",
      data: policy,
    });
  } catch (error) {
    console.error("Update pricing policy error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update pricing policy.",
    });
  }
};

// PATCH /api/admin/pricing-policies/:id/status
export const updatePricingPolicyStatusController = async (req, res) => {
  try {
    const policyId = Number(req.params.id);
    const { is_active } = req.body;

    if (!Number.isInteger(policyId) || policyId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid pricing policy ID.",
      });
    }

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
      });
    }

    const policy = await updatePricingPolicyStatus(policyId, is_active);

    if (!policy) {
      return res.status(404).json({
        success: false,
        message: "Pricing policy not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Pricing policy status updated successfully.",
      data: policy,
    });
  } catch (error) {
    console.error("Update pricing policy status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update pricing policy status.",
    });
  }
};

// DELETE /api/admin/pricing-policies/:id
export const deletePricingPolicyController = async (req, res) => {
  try {
    const policyId = Number(req.params.id);

    if (!Number.isInteger(policyId) || policyId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid pricing policy ID.",
      });
    }

    const deletedPolicy = await deletePricingPolicy(policyId);

    if (!deletedPolicy) {
      return res.status(404).json({
        success: false,
        message: "Pricing policy not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Pricing policy deleted successfully.",
    });
  } catch (error) {
    console.error("Delete pricing policy error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete pricing policy.",
    });
  }
};
