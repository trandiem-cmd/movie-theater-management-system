
import { useEffect, useState } from "react";
import {
  RefreshCw,
  Search,
  X,
  Eye,
  Save,
  BriefcaseBusiness,
  Mail,
  Phone,
  CalendarDays,
} from "lucide-react";

import AdminSidebar from "./adminSidebar";

import { useAuth } from "../../context/AuthContext";

import {
  getAdminCorporateBookings,
  updateAdminCorporateBooking,
  sendCorporateBookingEmail,
} from "../../api";

import "./BookingManagementPage.css";
import "./AdminCorporateBookingManagementPage.css";
import "../staff/StaffReservationsPage.css";

 const HELSINKI_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Helsinki",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getHelsinkiDateKey(date) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const parts = HELSINKI_DATE_FORMATTER.formatToParts(parsedDate);
  const year = parts.find((part) => part.type === "year").value;
  const month = parts.find((part) => part.type === "month").value;
  const day = parts.find((part) => part.type === "day").value;

  return `${year}-${month}-${day}`;
}

function addDaysToDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}


function AdminCorporateBookingManagementPage() {
  const { logout } = useAuth();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [updatedStatus, setUpdatedStatus] = useState("pending");
  const [saving, setSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [dateFilter, setDateFilter] = useState("90days");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState({
    type: "",
    message: "",
  });

  const monthOptions = [
  getPreviousMonth(1),
  getPreviousMonth(2),
];

function selectDateFilter(value) {
  setDateFilter(value);
  setCurrentPage(1);
}

  const requestsPerPage = 8;

  async function loadRequests() {
    try {
      setLoading(true);
      setError("");

      const response = await getAdminCorporateBookings();
      const loadedRequests = response.data || [];

      setRequests(loadedRequests);
      setLastUpdated(new Date());

      if (selectedRequest) {
        const updatedRequest = loadedRequests.find(
          (request) =>
            request.corporate_booking_id ===
            selectedRequest.corporate_booking_id
        );

        if (updatedRequest) {
          setSelectedRequest(updatedRequest);
          setUpdatedStatus(updatedRequest.status || "pending");
        }
      }
    } catch (err) {
      setError(
        err.message || "Failed to load corporate booking requests."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);


function getPreviousMonth(offset) {
  const todayParts = getHelsinkiDateKey(new Date()).split("-").map(Number);
  const [year, month] = todayParts;

  const date = new Date(Date.UTC(year, month - 1 - offset, 1));
  const monthStart = date.toISOString().slice(0, 10);

  const nextMonth = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
  );

  const monthEnd = addDaysToDateKey(
    nextMonth.toISOString().slice(0, 10),
    -1
  );

  const label = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);

  return {
    value: `month-${monthStart}`,
    start: monthStart,
    end: monthEnd,
    label,
  };
}

  function openRequestDetails(request) {
    setSelectedRequest(request);
    setUpdatedStatus(request.status || "pending");
    setError("");
  }

  function closeRequestDetails() {
    if (saving) return;

    setSelectedRequest(null);
    setError("");
  }

  async function handleSendEmail() {
  if (!selectedRequest) return;

  if (!emailSubject.trim() || !emailMessage.trim()) {
    setEmailFeedback({
      type: "error",
      message: "Please enter an email subject and message.",
    });
    return;
  }

  try {
    setSendingEmail(true);
    setEmailFeedback({ type: "", message: "" });

    await sendCorporateBookingEmail(
      selectedRequest.corporate_booking_id,
      {
        subject: emailSubject.trim(),
        message: emailMessage.trim(),
      }
    );

    setEmailFeedback({
      type: "success",
      message: "Email sent successfully!",
    });

    setEmailSubject("");
    setEmailMessage("");
    setShowEmailComposer(false);
  } catch (error) {
    setEmailFeedback({
      type: "error",
      message: error.message || "Failed to send email. Please try again.",
    });
  } finally {
    setSendingEmail(false);
  }
}

  async function handleSaveChanges() {
    if (!selectedRequest) return;

    try {
      setSaving(true);
      setError("");

      await updateAdminCorporateBooking(
  selectedRequest.corporate_booking_id,
  {
    status: updatedStatus,
  }
);

      await loadRequests();
      setSelectedRequest(null);
    } catch (err) {
      setError(err.message || "Failed to update the request.");
    } finally {
      setSaving(false);
    }
  }

  function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleString("en-GB", {
      timeZone: "Europe/Helsinki",
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function getStatusClass(status) {
    return String(status || "").toLowerCase();
  }

 const today = getHelsinkiDateKey(new Date());

const dateRanges = {
  "90days": {
    start: addDaysToDateKey(today, -89),
    end: today,
  },
};

monthOptions.forEach((month) => {
  dateRanges[month.value] = {
    start: month.start,
    end: month.end,
  };
});

if (dateFilter === "custom" && customStartDate && customEndDate) {
  dateRanges.custom = {
    start: customStartDate,
    end: customEndDate,
  };
}

const filteredRequests = requests.filter((request) => {
  const searchText = search.trim().toLowerCase();

  const searchableFields = [
    request.corporate_booking_id,
    request.organization_name,
    request.contact_name,
    request.contact_email,
    request.contact_phone,
    request.theater_name,
    request.theater_city,
    request.event_type,
    request.status,
  ];

  const matchesSearch =
    !searchText ||
    searchableFields.some((value) =>
      String(value ?? "").toLowerCase().includes(searchText)
    );

  const matchesStatus =
    statusFilter === "all" ||
    String(request.status || "").toLowerCase() === statusFilter;

  const requestDate = getHelsinkiDateKey(request.created_at);
  const selectedRange = dateRanges[dateFilter];
const matchesDate =
  dateFilter === "all"
    ? true
    : dateFilter === "custom" &&
      (!customStartDate || !customEndDate)
    ? false
    : Boolean(
        selectedRange &&
        requestDate &&
        requestDate >= selectedRange.start &&
        requestDate <= selectedRange.end
      );

  return matchesSearch && matchesStatus && matchesDate;
});
   
const totalPages = Math.ceil(
    filteredRequests.length / requestsPerPage
  );

  const currentRequests = filteredRequests.slice(
    (currentPage - 1) * requestsPerPage,
    currentPage * requestsPerPage
  );

  const pendingCount = filteredRequests.filter(
  (request) => request.status === "pending"
).length;

const approvedCount = filteredRequests.filter(
  (request) => request.status === "approved"
).length;

const rejectedCount = filteredRequests.filter(
  (request) => request.status === "rejected"
).length;
  return (
 
  <div className="admin-page">
    <div className="page-container"></div>
      <div className="admin-layout">
        <AdminSidebar onLogout={logout} />

        <main className="booking-management corporate-management">
          <div className="booking-header">
            <div className="booking-header-title">
              <div className="booking-title-row">
                <BriefcaseBusiness size={34} />
                <h1>Corporate Bookings</h1>
              </div>

              <p>Manage corporate and private screening requests.</p>
            </div>

            <div className="booking-header-actions">
              <button
                type="button"
                className="booking-refresh-button"
                onClick={loadRequests}
                disabled={loading}
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>
          </div>

          {/* Summary cards */}
          <section className="booking-summary-section">
            <div className="booking-summary-cards">
              <article className="booking-summary-card">
                <h3>Total Requests</h3>
                <p>{filteredRequests.length}</p>
              </article>

              <article className="booking-summary-card">
                <h3>Pending</h3>
                <p>{pendingCount}</p>
              </article>

              <article className="booking-summary-card">
                <h3>Approved</h3>
                <p>{approvedCount}</p>
              </article>

              <article className="booking-summary-card">
                <h3>Rejected</h3>
                <p>{rejectedCount}</p>
              </article>
            </div>
          </section>

          {/* Date filters */}
<section className="booking-date-filter">
  <button
  type="button"
  className={`booking-date-button ${
    dateFilter === "all" ? "active" : ""
  }`}
  onClick={() => selectDateFilter("all")}
>
  ALL
</button>
  <button
    type="button"
    className={`booking-date-button ${
      dateFilter === "90days" ? "active" : ""
    }`}
    onClick={() => selectDateFilter("90days")}
  >
    Past 90 Days
  </button>

  {monthOptions.map((month) => (
    <button
      type="button"
      key={month.value}
      className={`booking-date-button ${
        dateFilter === month.value ? "active" : ""
      }`}
      onClick={() => selectDateFilter(month.value)}
    >
      {month.label}
    </button>
  ))}

  <button
    type="button"
    className={`booking-date-button ${
      dateFilter === "custom" ? "active" : ""
    }`}
    onClick={() => selectDateFilter("custom")}
  >
    <CalendarDays size={16} />
    Customize date
  </button>
</section>

{dateFilter === "custom" && (
  <div className="booking-custom-date">
    <label>
      From
      <input
        type="date"
        value={customStartDate}
        max={customEndDate || undefined}
        onChange={(event) => {
          setCustomStartDate(event.target.value);
          setCurrentPage(1);
        }}
      />
    </label>

    <label>
      To
      <input
        type="date"
        value={customEndDate}
        min={customStartDate || undefined}
        onChange={(event) => {
          setCustomEndDate(event.target.value);
          setCurrentPage(1);
        }}
      />
    </label>
  </div>
)}

          {/* Search and status filter */}
          <div className="booking-toolbar">
            <div className="booking-search">
              <Search size={18} />

              <input
                type="text"
                placeholder="Search company, contact or request ID..."
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <select
              className="booking-status-filter"
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
              <option value="completed">Completed</option>
            </select>

          </div>

          {lastUpdated && (
            <p className="booking-last-updated">
              Last updated:{" "}
              {lastUpdated.toLocaleString("en-GB", {
                timeZone: "Europe/Helsinki",
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          )}

          {error && (
            <div className="booking-error" role="alert">
              {error}
            </div>
          )}

          {/* Requests table and right-side details panel */}
          {loading ? (
            <p className="booking-message">
              Loading corporate booking requests...
            </p>
          ) : (
            <div
              className={`staff-reservation-content ${
                selectedRequest ? "has-details" : ""
              }`}
            >
              {/* Left side: requests table */}
              <div className="booking-table-container">
                <table className="booking-table">
                  <thead>
                    <tr>
                      <th>Request ID</th>
                      <th>Company</th>
                      <th>Contact</th>
                      <th>Cinema</th>
                      <th>Event Type</th>
                      <th>Preferred Date</th>
                      <th>Guests</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {currentRequests.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="booking-empty">
                          No corporate booking requests found.
                        </td>
                      </tr>
                    ) : (
                      currentRequests.map((request) => (
                        <tr
                          key={request.corporate_booking_id}
                          className={
                            selectedRequest?.corporate_booking_id ===
                            request.corporate_booking_id
                              ? "selected-reservation"
                              : ""
                          }
                        >
                          <td>#{request.corporate_booking_id}</td>

                          <td>{request.organization_name}</td>

                          <td>
                            {request.contact_name}
                            <small>{request.contact_email}</small>
                          </td>

                          <td>
                            {request.theater_name}
                            <small>{request.theater_city}</small>
                          </td>

                          <td>{request.event_type}</td>

                          <td>
                            {formatDate(request.preferred_start_time)}
                          </td>

                          <td>{request.expected_people}</td>

                          <td>
                            <span
                              className={`booking-status ${getStatusClass(
                                request.status
                              )}`}
                            >
                              {request.status}
                            </span>
                          </td>

                          <td>
                           <button
                    type="button"
                    className="staff-reservation-view"
                    onClick={() => openRequestDetails(request)}
                  >
                    <Eye size={16} />
                    View
                  </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Pagination */}
                {filteredRequests.length > 0 && (
                  <div className="booking-pagination">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }
                      disabled={currentPage === 1}
                    >
                      Previous
                    </button>

                    <span>
                      Page {currentPage} of {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) =>
                          Math.min(totalPages, page + 1)
                        )
                      }
                      disabled={currentPage >= totalPages}
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>

              {/* Right side: details panel */}
              {selectedRequest && (
                <aside className="staff-reservation-details">
                  <div className="staff-reservation-details-header">
                    <h2>Corporate Booking Details</h2>

                    <button
                      type="button"
                      aria-label="Close corporate booking details"
                      disabled={saving}
                      onClick={closeRequestDetails}
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Request ID</span>
                    <p>#{selectedRequest.corporate_booking_id}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Status</span>
                    <p>{selectedRequest.status}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Company</span>
                    <p>{selectedRequest.organization_name || "—"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Contact Name</span>
                    <p>{selectedRequest.contact_name || "—"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Email</span>
                    <p>{selectedRequest.contact_email || "—"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Phone</span>
                    <p>{selectedRequest.contact_phone || "—"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Cinema</span>
                    <p>
                      {selectedRequest.theater_name || "—"}
                      {selectedRequest.theater_city
                        ? `, ${selectedRequest.theater_city}`
                        : ""}
                    </p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Event Type</span>
                    <p>{selectedRequest.event_type || "—"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Preferred Date & Time</span>
                    <p>
                      {formatDate(selectedRequest.preferred_start_time)}
                    </p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Expected Guests</span>
                    <p>{selectedRequest.expected_people}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Duration</span>
                    <p>{selectedRequest.duration || "Not specified"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Selected Movie</span>
                    <p>
                      {selectedRequest.movie_title || "No movie selected"}
                    </p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Room</span>
                    <p>{selectedRequest.room_name || "Not assigned"}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Selected Showtime</span>
                    <p>
                      {selectedRequest.showtime_start_time
                        ? formatDate(selectedRequest.showtime_start_time)
                        : "No showtime selected"}
                    </p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Submitted</span>
                    <p>{formatDate(selectedRequest.created_at)}</p>
                  </div>

                  <div className="staff-reservation-detail">
                    <span>Customer Message</span>
                    <p>
                      {selectedRequest.message || "No additional message."}
                    </p>
                  </div>

            {/* Contact Customer */}
            <div className="corporate-contact-section">
              <h3>Contact Customer</h3>

              <div className="corporate-contact-buttons">
                <button
                  type="button"
                  onClick={() => {
                    setEmailSubject("Regarding your RIO Cinema corporate booking");
                    setEmailMessage("");
                    setEmailFeedback({ type: "", message: "" });
                    setShowEmailComposer(true);
                  }}
                >
                  <Mail size={17} />
                  Email Customer
                </button>

                {selectedRequest.contact_phone && (
                  <a
                    href={`tel:${selectedRequest.contact_phone}`}
                    className="corporate-call-button"
                  >
                    <Phone size={17} />
                    Call Customer
                  </a>
                )}
              </div>

              {showEmailComposer && (
                <div className="corporate-email-composer">
                  <label>To</label>
                  <input
                    type="email"
                    value={selectedRequest.contact_email || ""}
                    readOnly
                  />

                  <label>Subject</label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(event) => setEmailSubject(event.target.value)}
                  />

                  <label>Message</label>
                  <textarea
                    rows={5}
                    value={emailMessage}
                    onChange={(event) => setEmailMessage(event.target.value)}
                    placeholder="Write your email to the customer..."
                  />

                  <button
                    type="button"
                    onClick={handleSendEmail}
                    disabled={
                      sendingEmail ||
                      !emailSubject.trim() ||
                      !emailMessage.trim()
                    }
                  >
                    <Mail size={16} />
                    {sendingEmail ? "Sending..." : "Send Email"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowEmailComposer(false)}
                    disabled={sendingEmail}
                  >
                    Cancel
                  </button>
                </div>
              )}

              {emailFeedback.message && (
                <p
                  className={`corporate-email-feedback ${emailFeedback.type}`}
                  role="status"
                >
                  {emailFeedback.message}
                </p>
              )}
            </div>

{/* Admin controls */}
<div className="corporate-admin-section">
  <label>Update Request Status</label>

  <div className="corporate-status-buttons">
    {["pending", "approved", "rejected"].map((status) => (
      <button
        key={status}
        type="button"
        className={`corporate-status-button ${status} ${
          updatedStatus === status ? "active" : ""
        }`}
        onClick={() => setUpdatedStatus(status)}
        disabled={saving}
        aria-pressed={updatedStatus === status}
      >
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </button>
    ))}
  </div>

  <button
    type="button"
    className="corporate-save-button"
    onClick={handleSaveChanges}
    disabled={saving}
  >
    <Save size={16} />
    {saving ? "Saving..." : "Save Changes"}
  </button>

  {error && (
    <p className="booking-error" role="alert">
      {error}
    </p>
  )}
</div>
                </aside>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default AdminCorporateBookingManagementPage;
