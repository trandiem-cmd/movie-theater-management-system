// Use the same-domain proxy in production to support session cookies.
const BASE_URL = import.meta.env.PROD
  ? "/api"
  : import.meta.env.VITE_API_BASE_URL;

// Test backend and database connection
export const testBackendConnection = async () => {
  const response = await fetch(`${BASE_URL}/health`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Backend connection failed");
  }

  return data;
};

// Auth
const handleResponse = async (response, defaultMessage) => {
  const data = await response.json();
  if (response.status === 401) {
    throw new Error("Authentication required.");
  }

  if (response.status === 403) {
    throw new Error("You do not have Admin permission.");
  }
  if (!response.ok) {
    throw new Error(data.message || defaultMessage);
  }

  return data;
};
export const login = async (email, password) => {
  const response = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Login failed.");
  }

  return data;
};

export const register = async (
  fullName,
  email,
  phone,
  dateOfBirth,
  password
) => {
  const response = await fetch(`${BASE_URL}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
      phone,
      date_of_birth: dateOfBirth,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Registration failed.");
  }

  return data;
};

export const getCurrentUser = async () => {
  const response = await fetch(`${BASE_URL}/auth/me`, {
    method: "GET",
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "Not authenticated");
    error.status = response.status;
    throw error;
  }

  return data.user;
};
export const logout = async () => {
  const response = await fetch(`${BASE_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Logout failed.");
  }

  return data;
};

// Update Profile
export const updateProfile = async (profileData) => {
  const response = await fetch(`${BASE_URL}/auth/profile`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      full_name: profileData.full_name,
      phone: profileData.phone,
      date_of_birth: profileData.date_of_birth,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Profile update failed.");
  }

  return data;
};
// Change Password
export const changePassword = async (
  currentPassword,
  newPassword,
  confirmPassword
) => {
  const response = await fetch(`${BASE_URL}/auth/change-password`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Password change failed.");
  }

  return data;
};
export const forgotPassword = async (email) => {
  const response = await fetch(`${BASE_URL}/auth/forgot-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to send OTP.");
  }

  return data;
};

export const verifyResetOtp = async (email, otp) => {
  const response = await fetch(`${BASE_URL}/auth/verify-reset-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      otp,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "OTP verification failed.");
  }

  return data;
};

export const resetPassword = async (
  email,
  otp,
  newPassword,
  confirmPassword
) => {
  const response = await fetch(`${BASE_URL}/auth/reset-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email,
      otp,
      new_password: newPassword,
      confirm_password: confirmPassword,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Password reset failed.");
  }

  return data;
};


/* Seat Management */

// Get room seats
export const getRoomSeats = async (roomId) => {
  const response = await fetch(`${BASE_URL}/rooms/${roomId}/seats`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load room seats");
};

// Get showtime seat availability
export const getShowtimeSeats = async (showtimeId) => {
  const response = await fetch(
    `${BASE_URL}/showtimes/${showtimeId}/seats`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to load showtime seats");
};

// Get movies for Staff Booking Management.
export const getMovies = async () => {
  const response = await fetch(`${BASE_URL}/movies`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load movies");
};

// Get scheduled showtimes for a movie.
export const getMovieShowtimes = async (movieId) => {
  const response = await fetch(
    `${BASE_URL}/movies/${movieId}/showtimes`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to load showtimes");
};

// Add seats
export const addRoomSeats = async (roomId, seats) => {
  const response = await fetch(`${BASE_URL}/admin/rooms/${roomId}/seats`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ seats }),
  });

  return handleResponse(response, "Failed to add seats");
};

// Generate complete seat layout
export const generateSeatLayout = async (roomId) => {
  const response = await fetch(
    `${BASE_URL}/admin/rooms/${roomId}/generate-seats`,
    {
      method: "POST",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to generate seat layout");
};

// Add wheelchair space
export const addWheelchairSpace = async (roomId, spaceNumber) => {
  const response = await fetch(
    `${BASE_URL}/admin/rooms/${roomId}/wheelchair-spaces`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ spaceNumber }),
    }
  );

  return handleResponse(response, "Failed to add wheelchair space");
};

// Update seat
export const updateSeat = async (seatId, seatData) => {
  const response = await fetch(`${BASE_URL}/admin/seats/${seatId}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(seatData),
  });

  return handleResponse(response, "Failed to update seat");
};

// Update wheelchair space
export const updateWheelchairSpace = async (spaceId, status) => {
  const response = await fetch(
    `${BASE_URL}/admin/wheelchair-spaces/${spaceId}`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status }),
    }
  );

  return handleResponse(response, "Failed to update wheelchair space");
};

// Delete one seat
export const deleteSeat = async (seatId) => {
  const response = await fetch(`${BASE_URL}/admin/seats/${seatId}`, {
    method: "DELETE",
    credentials: "include",
  });

  return handleResponse(response, "Failed to delete seat");
};

// Delete wheelchair space
export const deleteWheelchairSpace = async (spaceId) => {
  const response = await fetch(
    `${BASE_URL}/admin/wheelchair-spaces/${spaceId}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to delete wheelchair space");
};

// Delete one row
export const deleteSeatRow = async (roomId, rowNumber) => {
  const response = await fetch(
    `${BASE_URL}/admin/rooms/${roomId}/rows/${rowNumber}/seats`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to delete row");
};

// Delete multiple rows
export const deleteSeatRows = async (roomId, rowNumbers) => {
  const response = await fetch(
    `${BASE_URL}/admin/rooms/${roomId}/rows/seats`,
    {
      method: "DELETE",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ rowNumbers }),
    }
  );

  return handleResponse(response, "Failed to delete selected rows");
};

// Get admin rooms
export const getAdminRooms = async () => {
  const response = await fetch(`${BASE_URL}/admin/rooms`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load rooms");
};

// Get admin showtimes
export const getAdminShowtimes = async () => {
  const response = await fetch(`${BASE_URL}/admin/showtimes`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load showtimes");
};

// Admin Reports

// Get revenue report, optionally filtered by date range
export const getAdminRevenueReport = async (
  from = "",
  to = "",
  theaterId = "",
  roomId = "",
  showtimeId = ""
) => {
  const params = new URLSearchParams();

  if (from) params.append("from", from);
  if (to) params.append("to", to);
  if (theaterId) params.append("theaterId", theaterId);
  if (roomId) params.append("roomId", roomId);
  if (showtimeId) params.append("showtimeId", showtimeId);

  const queryString = params.toString();

  const url = `${BASE_URL}/admin/reports/revenue${
    queryString ? `?${queryString}` : ""
  }`;

  const response = await fetch(url, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load revenue report");
};

export const getAdminRevenueShowtimes = async (
  theaterId,
  roomId = ""
) => {
  const params = new URLSearchParams();

  params.append("theaterId", theaterId);

  if (roomId) {
    params.append("roomId", roomId);
  }

  const response = await fetch(
    `${BASE_URL}/admin/reports/revenue-showtimes?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to load showtimes");
};
// Get booking report
// Admin Reports

// Get booking report with date range
export const getAdminBookingReport = async (from, to) => {
  const params = new URLSearchParams();

  if (from) params.append("from", from);
  if (to) params.append("to", to);

  const response = await fetch(
    `${BASE_URL}/admin/reports/bookings?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to load booking report");
};

// Get occupancy report with date range
export const getAdminOccupancyReport = async (from, to) => {
  const params = new URLSearchParams();

  if (from) params.append("from", from);
  if (to) params.append("to", to);

  const response = await fetch(
    `${BASE_URL}/admin/reports/occupancy?${params.toString()}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to load occupancy report");
};

// Movies
// Theaters
const THEATER_API = `${BASE_URL}/admin/theaters`;

export const getTheaters = async () => {
  const response = await fetch(THEATER_API, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Could not load theaters.");
};

export const getTheaterCities = async () => {
  const response = await fetch(`${THEATER_API}/cities`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Could not load cities.");
};

export const createTheater = async (theaterData) => {
  const response = await fetch(THEATER_API, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(theaterData),
  });

  return handleResponse(response, "Could not save the theater.");
};

export const updateTheater = async (theaterId, theaterData) => {
  const response = await fetch(`${THEATER_API}/${theaterId}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(theaterData),
  });

  return handleResponse(response, "Could not save the theater.");
};

export const deleteTheaterAPI = async (theaterId) => {
  const response = await fetch(`${THEATER_API}/${theaterId}`, {
    method: "DELETE",
    credentials: "include",
  });

  return handleResponse(response, "Could not delete the theater.");
};

// ROOM API

const ROOM_API = `${BASE_URL}/admin/rooms`;

export const getTheaterRooms = async (theaterId) => {
  const response = await fetch(`${THEATER_API}/${theaterId}/rooms`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Could not load rooms.");
};

export const createRoom = async (theaterId, roomData) => {
  const response = await fetch(`${THEATER_API}/${theaterId}/rooms`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(roomData),
  });

  return handleResponse(response, "Could not save the room.");
};

export const updateRoom = async (roomId, roomData) => {
  const response = await fetch(`${ROOM_API}/${roomId}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(roomData),
  });

  return handleResponse(response, "Could not save the room.");
};

export const deleteRoomAPI = async (roomId) => {
  const response = await fetch(`${ROOM_API}/${roomId}`, {
    method: "DELETE",
    credentials: "include",
  });

  return handleResponse(response, "Could not delete the room.");
};
// Seats
// Showtimes
// Create a reservation
export const createReservation = async ({
  showtimeId,
  customerEmail,
  seatIds,
  wheelchairSpaceIds,
}) => {
  const response = await fetch(`${BASE_URL}/reservations`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      showtimeId,
      customerEmail,
      seatIds,
      wheelchairSpaceIds,
    }),
  });

  return handleResponse(response, "Failed to create reservation");
};

// Create a counter reservation for a customer (Staff/Admin).
export const createStaffReservation = async ({
  showtimeId,
  customerEmail,
  seatIds,
  wheelchairSpaceIds,
}) => {
  const response = await fetch(`${BASE_URL}/reservations/staff`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      showtimeId,
      customerEmail,
      seatIds,
      wheelchairSpaceIds,
    }),
  });

  return handleResponse(response, "Failed to create staff reservation");
};

// Update an existing reservation
export const updateReservation = async ({
  reservationId,
  showtimeId,
  customerEmail,
  seatIds,
  wheelchairSpaceIds,
}) => {
  const response = await fetch(
    `${BASE_URL}/reservations/${reservationId}`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        showtimeId,
        customerEmail,
        seatIds,
        wheelchairSpaceIds,
      }),
    }
  );

  return handleResponse(response, "Failed to update reservation");
};


// Retrieve all reservations for authorized staff and admins.
export const getReservations = async () => {
  const response = await fetch(`${BASE_URL}/reservations`, {
    method: "GET",
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to load reservations"
    );
  }

  return data;
};


// Retrieve reservation details
export const getReservation = async (reservationId) => {
  const response = await fetch(
    `${BASE_URL}/reservations/${reservationId}`,
    {
      method: "GET",
      credentials: "include",
    }
  );
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data.message || "Failed to load reservation"
    );
    error.status = response.status;
    throw error;
  }

  return data;
};

// Cancel a reservation
export const cancelReservation = async (reservationId) => {
  const response = await fetch(
    `${BASE_URL}/reservations/${reservationId}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to cancel reservation");
};

// Bookings

export const createBooking = async ({
  reservationId,
  bookingType,
  tickets,
  ticketAssignments,
  customerEmail,
}) => {
  const response = await fetch(`${BASE_URL}/bookings`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      reservationId,
      bookingType,
      tickets,
      ticketAssignments,
      customerEmail,
    }),
  });

  return handleResponse(response, "Failed to create booking");
};


// Get confirmed bookings for Staff and Admin.
export const getBookings = async () => {
  const response = await fetch(`${BASE_URL}/bookings`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load bookings");
};

// Admin Bookings

// Get all admin bookings
export const getAdminBookings = async () => {
  const response = await fetch(`${BASE_URL}/admin/bookings`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load admin bookings");
};

// Get counter payments for Staff and Admin.
export async function getCounterPayments() {
  const response = await fetch(`${BASE_URL}/payments/counter`, {
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to load counter payments");
  }

  return data;
}

// Confirm a counter payment using the stored booking amount.
export async function confirmCounterPayment(bookingId) {
  const response = await fetch(
    `${BASE_URL}/bookings/${bookingId}/confirm`,
    {
      method: "POST",
      credentials: "include",
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to confirm counter payment");
  }

  return data;
}

// Cancel a booking (Staff/Admin).
export const cancelBooking = async (bookingId) => {
  const response = await fetch(
    `${BASE_URL}/bookings/${bookingId}/cancel`,
    {
      method: "PATCH",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to cancel booking");
};

// Cancel a pending and unpaid booking (Registered customer).
export const cancelCustomerBooking = async (bookingId) => {
  const response = await fetch(
    `${BASE_URL}/bookings/${bookingId}/customer-cancel`,
    {
      method: "PATCH",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to cancel booking");
};

/* My Tickets */

// Get upcoming tickets
export const getMyTickets = async () => {
  const response = await fetch(`${BASE_URL}/tickets/my-tickets`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load my tickets");
};

// Get ticket history
export const getTicketHistory = async () => {
  const response = await fetch(`${BASE_URL}/tickets/history`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load ticket history");
};

// Get loyalty progress
export const getLoyaltyProgress = async () => {
  const response = await fetch(`${BASE_URL}/tickets/loyalty`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(response, "Failed to load loyalty progress");
};

export const getMyPendingBookings = async () => {
  const response = await fetch(
    `${BASE_URL}/tickets/pending-bookings`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(
    response,
    "Failed to load pending bookings"
  );
};

export const resumeOnlinePayment = async (bookingId) => {
  const response = await fetch(
    `${BASE_URL}/payments/bookings/${bookingId}/resume`,
    {
      method: "POST",
      credentials: "include",
    }
  );

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data.message || "Unable to resume payment."
    );
    error.status = response.status;
    throw error;
  }

  return data;
};


// =====================================
// ADMIN PRICING POLICY MANAGEMENT
// =====================================

// Get all pricing policies
export const getPricingPolicies = async () => {
  const response = await fetch(
    `${BASE_URL}/admin/pricing-policies`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to load pricing policies");
};

// Create pricing policy
export const createPricingPolicy = async (policyData) => {
  const response = await fetch(
    `${BASE_URL}/admin/pricing-policies`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(policyData),
    }
  );

  return handleResponse(response, "Failed to create pricing policy");
};

// Update pricing policy
export const updatePricingPolicy = async (policyId, policyData) => {
  const response = await fetch(
    `${BASE_URL}/admin/pricing-policies/${policyId}`,
    {
      method: "PUT",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(policyData),
    }
  );

  return handleResponse(response, "Failed to update pricing policy");
};

// Activate or deactivate pricing policy
export const updatePricingPolicyStatus = async (policyId, isActive) => {
  const response = await fetch(
    `${BASE_URL}/admin/pricing-policies/${policyId}/status`,
    {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ is_active: isActive }),
    }
  );

  return handleResponse(response, "Failed to update pricing policy status");
};

// Delete pricing policy
export const deletePricingPolicy = async (policyId) => {
  const response = await fetch(
    `${BASE_URL}/admin/pricing-policies/${policyId}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );

  return handleResponse(response, "Failed to delete pricing policy");
};

// Validate a ticket for cinema entry (Staff and Admin)
export const validateTicket = async (ticketCode) => {
  const response = await fetch(`${BASE_URL}/tickets/validate`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ticket_code: ticketCode,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || "Failed to validate ticket");
    error.status = response.status;
    error.validationStatus = data.status;
    error.ticket = data.ticket;
    throw error;
  }

  return data;
};

// Get today's validated ticket count
export const getValidatedTicketsToday = async () => {
  const response = await fetch(`${BASE_URL}/tickets/validated-today`, {
    method: "GET",
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to load validated tickets");
  }

  return data;
};




// Submit a corporate booking request.
export const createCorporateBooking = async (bookingData) => {
  const response = await fetch(`${BASE_URL}/corporate-bookings`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(bookingData),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Failed to submit corporate booking request"
    );
  }

  return data;
};

// Get the logged-in customer's corporate booking requests.
export const getMyCorporateBookings = async () => {
  const response = await fetch(`${BASE_URL}/corporate-bookings/my`, {
    method: "GET",
    credentials: "include",
  });

  return handleResponse(
    response,
    "Failed to load your corporate booking requests"
  );
};



// ADMIN CORPORATE BOOKING MANAGEMENT

// Get all corporate booking requests (Admin).
export const getAdminCorporateBookings = async () => {
  const response = await fetch(
    `${BASE_URL}/admin/corporate-bookings`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return handleResponse(
    response,
    "Failed to load corporate booking requests"
  );
};

// Update a corporate booking request status and admin note.
export const updateAdminCorporateBooking = async (
  bookingId,
  updateData
) => {
  const response = await fetch(
    `${BASE_URL}/admin/corporate-bookings/${bookingId}`,
    {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updateData),
    }
  );

  return handleResponse(
    response,
    "Failed to update corporate booking request"
  );
};

// Send an email to a corporate booking customer (Admin).
export const sendCorporateBookingEmail = async (
  bookingId,
  emailData
) => {
  const response = await fetch(
    `${BASE_URL}/admin/corporate-bookings/${bookingId}/email`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailData),
    }
  );

  return handleResponse(
    response,
    "Failed to send email to customer"
  );
};
// Customer ticket pricing
export const calculateTicketPricing = async (showtimeId, ticketType) => {
  const response = await fetch(`${BASE_URL}/pricing/calculate`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ showtimeId, ticketType }),
  });

  return handleResponse(response, "Failed to calculate ticket price");
};