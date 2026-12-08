import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  UserPlus,
  Search,
  ChevronLeft,
  ChevronRight,
  UserRound,
  ShieldCheck,
  ShieldOff,
  Plus,
  ArrowLeft,
} from "lucide-react";

import AdminSidebar from "../../pages/admin/adminSidebar";
import "./UserManagementPage.css";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const PAGE_SIZE = 5;

const emptyForm = {
  full_name: "",
  email: "",
  password: "",
  phone: "",
  date_of_birth: "",
};

function getStatusLabel(status) {
  return status === "active" ? "Active" : "Inactive";
}

function UserManagementPage() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [page, setPage] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load staff accounts.
  async function loadUsers() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${BASE_URL}/admin/users`, {
        method: "GET",
        credentials: "include",
      });

      const data = await response.json();

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not load staff accounts.");
      }

      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || "Could not load staff accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  // Search and filter.
  const filteredUsers = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return users.filter((user) => {
      const matchesSearch =
        user.full_name?.toLowerCase().includes(searchText) ||
        user.email?.toLowerCase().includes(searchText) ||
        String(user.user_id).includes(searchText);

      const matchesStatus =
        !selectedStatus || user.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [users, search, selectedStatus]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredUsers.length / PAGE_SIZE)
  );

  const visibleUsers = filteredUsers.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // Statistics.
  const activeUsers = users.filter(
    (user) => user.status === "active"
  ).length;

  const inactiveUsers = users.filter(
    (user) => user.status === "inactive"
  ).length;

  // Open add staff form.
  function openAddForm() {
    setError("");
    setSuccess("");
    setForm({ ...emptyForm });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setForm({ ...emptyForm });
    setError("");
  }

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Create staff account.
  async function saveStaff(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.full_name.trim() ||
      !form.email.trim() ||
      !form.password
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${BASE_URL}/admin/users`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: form.full_name.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
          phone: form.phone.trim() || null,
          date_of_birth: form.date_of_birth || null,
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not create staff account.");
      }

      setUsers((previous) => [data.user, ...previous]);
      setShowForm(false);
      setForm({ ...emptyForm });
      setPage(1);
      setSuccess("Staff account created successfully.");
    } catch (err) {
      setError(err.message || "Could not create staff account.");
    } finally {
      setSaving(false);
    }
  }

  // Activate or deactivate staff account.
  async function toggleStatus(user) {
    const nextStatus =
      user.status === "active" ? "inactive" : "active";

    const confirmed = window.confirm(
      `Are you sure you want to ${nextStatus === "inactive" ? "deactivate" : "activate"} ${user.full_name}'s account?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setUpdatingId(user.user_id);

    try {
      const response = await fetch(
        `${BASE_URL}/admin/users/${user.user_id}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const data = await response.json();

      if (response.status === 401) {
        navigate("/login");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Could not update staff status.");
      }

      setUsers((previous) =>
        previous.map((item) =>
          item.user_id === user.user_id ? data.user : item
        )
      );

      setSuccess(
        `${user.full_name}'s account is now ${nextStatus}.`
      );
    } catch (err) {
      setError(err.message || "Could not update staff status.");
    } finally {
      setUpdatingId(null);
    }
  }

  // Logout.
  async function handleLogout() {
    try {
      const response = await fetch(`${BASE_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok && response.status !== 401) {
        const data = await response.json();
        throw new Error(data.message || "Could not log out.");
      }

      navigate("/login");
    } catch (err) {
      setError(err.message || "Could not log out.");
    }
  }

  return (
    <div className="admin-page">
      <div className="page-container">
        <div className="admin-layout">
          <AdminSidebar onLogout={handleLogout} />

          <main className="admin-main user-management">
            <div className="admin-page-header">
              <div className="admin-page-heading">
                <div className="admin-page-heading-title">
                  <Users size={34} />
                  <h1>User Management</h1>
                </div>

                <p>
                  Manage staff accounts and control their access to the
                  cinema management system.
                </p>
              </div>

              {!showForm && (
                <div className="admin-page-header-actions">
                  <button
                    className="add-location-button"
                    onClick={openAddForm}
                  >
                    <Plus size={18} />
                    Add Staff
                  </button>
                </div>
              )}
            </div>

            {error && (
              <p className="admin-feedback error" role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className="admin-feedback success" role="status">
                {success}
              </p>
            )}

            {showForm ? (
              <section className="add-location-form-container user-form-container">
                <div className="user-form-heading">
                  <button
                    type="button"
                    className="back-button"
                    onClick={cancelForm}
                    disabled={saving}
                  >
                    <ArrowLeft size={17} />
                    Back to Staff
                  </button>

                  <h2>Add New Staff Account</h2>
                  <p>
                    Create a staff account. New staff accounts are active
                    by default.
                  </p>
                </div>

                <form onSubmit={saveStaff}>
                  <div className="location-form-grid">
                    <div className="form-column">
                      <div className="form-group">
                        <label>
                          Full Name<span>*</span>
                        </label>
                        <input
                          type="text"
                          name="full_name"
                          maxLength="100"
                          value={form.full_name}
                          onChange={handleFormChange}
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          Email Address<span>*</span>
                        </label>
                        <input
                          type="email"
                          name="email"
                          maxLength="255"
                          value={form.email}
                          onChange={handleFormChange}
                          required
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          Password<span>*</span>
                        </label>
                        <input
                          type="password"
                          name="password"
                          minLength="8"
                          value={form.password}
                          onChange={handleFormChange}
                          placeholder="At least 8 characters"
                          required
                        />
                      </div>
                    </div>

                    <div className="form-column">
                      <div className="form-group">
                        <label>Phone</label>
                        <input
                          type="tel"
                          name="phone"
                          maxLength="20"
                          value={form.phone}
                          onChange={handleFormChange}
                        />
                      </div>

                      <div className="form-group">
                        <label>Date of Birth</label>
                        <input
                          type="date"
                          name="date_of_birth"
                          value={form.date_of_birth}
                          onChange={handleFormChange}
                        />
                      </div>

                      <div className="user-role-note">
                        <ShieldCheck size={19} />
                        <div>
                          <strong>Account Role: Staff</strong>
                          <span>
                            Staff permissions are assigned automatically.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="form-buttons">
                    <button
                      type="button"
                      className="cancel-button"
                      onClick={cancelForm}
                      disabled={saving}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="save-button"
                      disabled={saving}
                    >
                      {saving ? "Creating..." : "Create Staff Account"}
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <>
                <section className="user-summary-cards">
                  <div className="user-summary-card">
                    <Users size={24} />
                    <div>
                      <strong>{users.length}</strong>
                      <span>Total Staff</span>
                    </div>
                  </div>

                  <div className="user-summary-card">
                    <ShieldCheck size={24} />
                    <div>
                      <strong>{activeUsers}</strong>
                      <span>Active Staff</span>
                    </div>
                  </div>

                  <div className="user-summary-card">
                    <ShieldOff size={24} />
                    <div>
                      <strong>{inactiveUsers}</strong>
                      <span>Inactive Staff</span>
                    </div>
                  </div>
                </section>

                <div className="user-filters">
                  <div className="user-search">
                    <Search size={21} />
                    <input
                      type="text"
                      placeholder="Search by name, email or ID"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setPage(1);
                      }}
                    />
                  </div>

                  <select
                    className="user-status-filter"
                    value={selectedStatus}
                    onChange={(event) => {
                      setSelectedStatus(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div className="user-pagination">
                  <span>
                    {filteredUsers.length} staff account
                    {filteredUsers.length === 1 ? "" : "s"}
                  </span>

                  <div>
                    <button
                      onClick={() =>
                        setPage((current) => Math.max(1, current - 1))
                      }
                      disabled={page === 1}
                      aria-label="Previous page"
                    >
                      <ChevronLeft />
                    </button>

                    <span>{page} / {totalPages}</span>

                    <button
                      onClick={() =>
                        setPage((current) =>
                          Math.min(totalPages, current + 1)
                        )
                      }
                      disabled={page === totalPages}
                      aria-label="Next page"
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>

                <section className="user-list">
                  <h2>Staff Accounts</h2>

                  {loading ? (
                    <p className="empty-message">
                      Loading staff accounts...
                    </p>
                  ) : visibleUsers.length === 0 ? (
                    <p className="empty-message">
                      No staff accounts found.
                    </p>
                  ) : (
                    visibleUsers.map((user) => (
                      <div className="user-row" key={user.user_id}>
                        <div className="user-avatar">
                          <UserRound size={23} />
                        </div>

                        <div className="user-details">
                          <strong>{user.full_name}</strong>
                          <span>{user.email}</span>
                          <small>
                            Staff ID: {user.user_id}
                            {user.phone ? ` · ${user.phone}` : ""}
                          </small>
                        </div>

                        <span className="user-role">Staff</span>

                        <span
                          className={`user-status ${
                            user.status === "inactive" ? "inactive" : ""
                          }`}
                        >
                          {getStatusLabel(user.status)}
                        </span>

                        <div className="user-actions">
                          <button
                            className={
                              user.status === "active"
                                ? "deactivate-user-button"
                                : "activate-user-button"
                            }
                            onClick={() => toggleStatus(user)}
                            disabled={updatingId === user.user_id}
                          >
                            {updatingId === user.user_id
                              ? "Updating..."
                              : user.status === "active"
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </section>
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

export default UserManagementPage;
