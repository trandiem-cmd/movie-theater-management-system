import { useEffect, useState } from "react";
import {
  getTheaters,
  getPricingPolicies,
  createPricingPolicy,
  updatePricingPolicy,
  updatePricingPolicyStatus,
  deletePricingPolicy,
} from "../../api";
import { useAuth } from "../../context/AuthContext";
import AdminSidebar from "./adminSidebar";
import "./PricingPolicyManagementPage.css";

const emptyForm = {
  name: "",
  description: "",
  adjustment_type: "discount",
  adjustment_percentage: "",
  scope: "all_theaters",
  theater_id: "",
  priority: 1,
  start_date: "",
  end_date: "",
  is_active: true,
};

function toLocalDateTime(value) {
  if (!value) return "";

  const date = new Date(value);
  const timezoneOffset = date.getTimezoneOffset() * 60000;

  return new Date(date.getTime() - timezoneOffset)
    .toISOString()
    .slice(0, 16);
}

function toISOStringOrNull(value) {
  return value ? new Date(value).toISOString() : null;
}

function PricingPolicyManagementPage() {
  const { logout } = useAuth();

  const [policies, setPolicies] = useState([]);
  const [theaters, setTheaters] = useState([]);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [policyResponse, theaterResponse] = await Promise.all([
        getPricingPolicies(),
        getTheaters(),
      ]);

      setPolicies(policyResponse.data || []);
      setTheaters(theaterResponse.data || []);
    } catch (err) {
      setError(err.message || "Failed to load pricing policies.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
  }

  function handleEdit(policy) {
    setEditingId(policy.policy_id);

    setForm({
      name: policy.name || "",
      description: policy.description || "",
      adjustment_type: policy.adjustment_type,
      adjustment_percentage: policy.adjustment_percentage,
      scope: policy.scope,
      theater_id: policy.theater_id
        ? String(policy.theater_id)
        : "",
      priority: policy.priority || 1,
      start_date: toLocalDateTime(policy.start_date),
      end_date: toLocalDateTime(policy.end_date),
      is_active: policy.is_active,
    });

    setMessage("");
    setError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (
      form.scope === "specific_theater" &&
      !form.theater_id
    ) {
      setError("Please select a theater.");
      return;
    }

    if (
      form.start_date &&
      form.end_date &&
      new Date(form.end_date) <= new Date(form.start_date)
    ) {
      setError("End date must be later than start date.");
      return;
    }

    const policyData = {
      name: form.name.trim(),
      description: form.description.trim(),
      adjustment_type: form.adjustment_type,
      adjustment_percentage: Number(form.adjustment_percentage),
      scope: form.scope,
      theater_id:
        form.scope === "specific_theater"
          ? Number(form.theater_id)
          : null,
      conditions: {},
      priority: Number(form.priority),
      start_date: toISOStringOrNull(form.start_date),
      end_date: toISOStringOrNull(form.end_date),
      is_active: form.is_active,
    };

    setSaving(true);

    try {
      if (editingId) {
        await updatePricingPolicy(editingId, policyData);
        setMessage("Pricing policy updated successfully.");
      } else {
        await createPricingPolicy(policyData);
        setMessage("Pricing policy created successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to save pricing policy.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(policy) {
    setError("");
    setMessage("");

    try {
      await updatePricingPolicyStatus(
        policy.policy_id,
        !policy.is_active
      );

      setMessage("Pricing policy status updated.");
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to update policy status.");
    }
  }

  async function handleDelete(policy) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${policy.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      await deletePricingPolicy(policy.policy_id);

      if (editingId === policy.policy_id) {
        resetForm();
      }

      setMessage("Pricing policy deleted successfully.");
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to delete pricing policy.");
    }
  }

  function formatDate(value) {
    if (!value) return "No limit";

    return new Date(value).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }


  return (
    <div className="admin-page">
      <div className="page-container">
        <div className="header-title">
          Pricing Policy Management
        </div>

        <div className="admin-layout">
          <AdminSidebar onLogout={logout} />

          <main className="admin-main pricing-policy-main">
            <div className="pricing-page-heading">
              <div>
                <h2>Pricing Policies</h2>
                <p>
                  Create and manage discounts and surcharges for cinema bookings.
                </p>
              </div>

              <button
                type="button"
                className="pricing-refresh-button"
                onClick={loadData}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {error && (
              <p className="empty-message admin-feedback error" role="alert">
                {error}
              </p>
            )}

            {message && (
              <p className="empty-message admin-feedback success" role="status">
                {message}
              </p>
            )}

            <section className="pricing-form-section">
              <h2>
                {editingId ? "Edit Pricing Policy" : "Create Pricing Policy"}
              </h2>

              <form onSubmit={handleSubmit} className="pricing-form">
                <div className="pricing-form-grid">
                  <div className="pricing-field">
                    <label htmlFor="policy-name">Policy Name</label>
                    <input
                      id="policy-name"
                      name="name"
                      type="text"
                      value={form.name}
                      onChange={handleChange}
                      placeholder="e.g. Summer Discount"
                      required
                    />
                  </div>

                  <div className="pricing-field">
                    <label htmlFor="adjustment-type">Adjustment Type</label>
                    <select
                      id="adjustment-type"
                      name="adjustment_type"
                      value={form.adjustment_type}
                      onChange={handleChange}
                      required
                    >
                      <option value="discount">Discount</option>
                      <option value="surcharge">Surcharge</option>
                    </select>
                  </div>

                  <div className="pricing-field">
                    <label htmlFor="adjustment-percentage">
                      Percentage (%)
                    </label>
                    <input
                      id="adjustment-percentage"
                      name="adjustment_percentage"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.adjustment_percentage}
                      onChange={handleChange}
                      placeholder="e.g. 10"
                      required
                    />
                  </div>

                  <div className="pricing-field">
                    <label htmlFor="policy-priority">Priority</label>
                    <input
                      id="policy-priority"
                      name="priority"
                      type="number"
                      min="1"
                      step="1"
                      value={form.priority}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  <div className="pricing-field">
                    <label htmlFor="policy-scope">Applies To</label>
                    <select
                      id="policy-scope"
                      name="scope"
                      value={form.scope}
                      onChange={handleChange}
                      required
                    >
                      <option value="all_theaters">All Theaters</option>
                      <option value="specific_theater">Specific Theater</option>
                    </select>
                  </div>

                  {form.scope === "specific_theater" && (
                    <div className="pricing-field">
                      <label htmlFor="policy-theater">Select Theater</label>
                      <select
                        id="policy-theater"
                        name="theater_id"
                        value={form.theater_id}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Choose a theater</option>
                        {theaters.map((theater) => (
                          <option
                            key={theater.theater_id}
                            value={theater.theater_id}
                          >
                            {theater.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="pricing-field">
                    <label htmlFor="policy-start">Start Date</label>
                    <input
                      id="policy-start"
                      name="start_date"
                      type="datetime-local"
                      value={form.start_date}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="pricing-field">
                    <label htmlFor="policy-end">End Date</label>
                    <input
                      id="policy-end"
                      name="end_date"
                      type="datetime-local"
                      value={form.end_date}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="pricing-field full-width">
                    <label htmlFor="policy-description">Description</label>
                    <textarea
                      id="policy-description"
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      rows="3"
                      placeholder="Describe when this policy should apply..."
                    />
                  </div>
                </div>

                <label className="pricing-active-checkbox">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={form.is_active}
                    onChange={handleChange}
                  />
                  Active policy
                </label>

                <div className="pricing-form-actions">
                  <button
                    type="submit"
                    className="pricing-primary-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Update Policy"
                        : "Create Policy"}
                  </button>

                  {editingId && (
                    <button
                      type="button"
                      className="pricing-secondary-button"
                      onClick={resetForm}
                    >
                      Cancel Editing
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="pricing-list-section">
              <h2>Existing Pricing Policies</h2>

              {loading ? (
                <p className="empty-message">Loading pricing policies...</p>
              ) : policies.length === 0 ? (
                <p className="empty-message">
                  No pricing policies have been created yet.
                </p>
              ) : (
                <div className="pricing-table-wrapper">
                  <table className="pricing-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Adjustment</th>
                        <th>Scope</th>
                        <th>Priority</th>
                        <th>Validity</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {policies.map((policy) => (
                        <tr key={policy.policy_id}>
                          <td>
                            <strong>{policy.name}</strong>
                            {policy.description && (
                              <small>{policy.description}</small>
                            )}
                          </td>

                          <td>
                            <span
                              className={
                                policy.adjustment_type === "discount"
                                  ? "discount-text"
                                  : "surcharge-text"
                              }
                            >
                              {policy.adjustment_type === "discount"
                                ? "Discount"
                                : "Surcharge"}{" "}
                              {Number(policy.adjustment_percentage)}%
                            </span>
                          </td>

                          <td>
                            {policy.scope === "all_theaters"
                              ? "All theaters"
                              : policy.theater_name || "Specific theater"}
                          </td>

                          <td>{policy.priority}</td>

                          <td>
                            <small>
                              From: {formatDate(policy.start_date)}
                            </small>
                            <small>
                              Until: {formatDate(policy.end_date)}
                            </small>
                          </td>

                          <td>
                            <span
                              className={
                                policy.is_active
                                  ? "policy-status active"
                                  : "policy-status inactive"
                              }
                            >
                              {policy.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>

                          <td>
                            <div className="pricing-action-buttons">
                              <button
                                type="button"
                                onClick={() => handleEdit(policy)}
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => handleToggleStatus(policy)}
                              >
                                {policy.is_active ? "Deactivate" : "Activate"}
                              </button>

                              <button
                                type="button"
                                className="delete-policy-button"
                                onClick={() => handleDelete(policy)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </main>
        </div>
      </div>
    </div>
  );

}

export default PricingPolicyManagementPage;