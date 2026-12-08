
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Footer from "./components/common/Footer";
import Header from "./components/common/Header";
import ProtectedRoute from "./components/common/ProtectedRoute";
import MovieManagementPage from "./pages/admin/MovieManagementPage";

import ShowtimeManagementPage from "./pages/admin/ShowtimeManagementPage";
import AddShowtimePage from "./pages/admin/AddShowtimePage";
import TheaterManagementPage from "./pages/admin/TheaterManagementPage";
import DashboardPage from "./pages/admin/DashboardPage";
import ReportsPage from "./pages/admin/ReportsPage";
import BookingManagementPage from "./pages/admin/BookingManagementPage";
import PricingPolicyManagementPage from "./pages/admin/PricingPolicyManagementPage";
import UserManagementPage from "./pages/admin/UserManagementPage";

import HomePage from "./pages/customer/HomePage";
import MovieListPage from "./pages/customer/MovieListPage";
import MovieDetailPage from "./pages/customer/MovieDetailPage";

import SeatSelectionPage from "./pages/customer/SeatSelectionPage";
import SeatManagementPage from "./pages/admin/SeatManagementPage";

import PaymentSuccessPage from "./pages/customer/PaymentSuccessPage";
import PaymentCancelPage from "./pages/customer/PaymentCancelPage";
import MyTicketsPage from "./pages/customer/MyTicketsPage";

import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import VerifyResetOtpPage from "./pages/auth/VerifyResetOtpPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import ProfilePage from "./pages/auth/ProfilePage";
import TheaterListPage from "./pages/customer/TheaterListPage";

import StaffLayout from "./pages/staff/StaffLayout";
import StaffDashboardPage from "./pages/staff/StaffDashboardPage";
import StaffReservationsPage from "./pages/staff/StaffReservationsPage";
import StaffBookingsPage from "./pages/staff/StaffBookingsPage";
import StaffCounterPaymentsPage from "./pages/staff/StaffCounterPaymentsPage";
import StaffTicketValidationPage from "./pages/staff/StaffTicketValidationPage";

import AdminCounterPaymentsPage from "./pages/admin/AdminCounterPaymentsPage";
import AdminTicketValidationPage from "./pages/admin/AdminTicketValidationPage";
import AdminReservationsPage from "./pages/admin/AdminReservationsPage";

import CorporateBookingsPage from "./pages/customer/CorporateBookingsPage";
import AdminCorporateBookingManagementPage from "./pages/admin/AdminCorporateBookingManagementPage";


import ContactPage from "./components/common/ContactPage";

import HelpSupportPage from "./pages/customer/HelpSupportPage";
import BookingInfoPage from "./pages/customer/BookingInfoPage";

import "./App.css";


function App() {
  return (
    <BrowserRouter>
      
      <main className="main-content">
        <Header />
        <Routes>
          {/* Customer pages */}
          <Route path="/" element={<HomePage />} />
          <Route path="/movies" element={<MovieListPage />} />
          <Route path="/movies/:id" element={<MovieDetailPage />} />

          <Route path="/corporate" element={<CorporateBookingsPage />} />
          <Route
            path="/private-screening"
            element={<Navigate to="/corporate" replace />}
          />
          <Route path="/help" element={<HelpSupportPage />} />
          <Route path="/booking-info" element={<BookingInfoPage />} />

          <Route path="/contact" element={<ContactPage />} />
          <Route path="/theaters" element={<TheaterListPage />} />
          <Route
            path="/payment/success"
            element={<PaymentSuccessPage />}
          />

          <Route
            path="/payment/cancel"
            element={<PaymentCancelPage />}
          />
          {/* Authentication */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/forgot-password"
            element={<ForgotPasswordPage />}
          />
          <Route
            path="/verify-reset-otp"
            element={<VerifyResetOtpPage />}
          />
          <Route
            path="/reset-password"
            element={<ResetPasswordPage />}
          />

          {/* Protected customer pages */}
          <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<ProfilePage />} />
            
          </Route>

          <Route element={<ProtectedRoute allowedRole="customer" />}>
            <Route path="/my-tickets" element={<MyTicketsPage />} />
          </Route>
            {/* Admin pages */}
            <Route element={<ProtectedRoute allowedRole="admin" />}>
              <Route
                path="/admin/dashboard"
                element={<DashboardPage />}
              />

              <Route
                path="/admin/movies"
                element={<MovieManagementPage />}
              />
              <Route
                path="/admin/reports"
                element={<ReportsPage />}
              />
              <Route
                path="/admin/reservations"
                element={<AdminReservationsPage />}
              />
              <Route
                path="/admin/bookings"
                element={<BookingManagementPage />}
              />
              <Route
              path="/admin/corporate-bookings"
              element={<AdminCorporateBookingManagementPage />}
            />
              <Route
               path="/admin/ticket-validation"
               element={<AdminTicketValidationPage />}
            />
              <Route
                path="/admin/pricing-policies"
                element={<PricingPolicyManagementPage />}
              />
              <Route
                path="/admin/users"
                element={<UserManagementPage />}
              />
              <Route
                path="/admin/theaters"
                element={<TheaterManagementPage />}
              />
            </Route>
            {/* Customer Seat Selection */}
            <Route
              path="/showtimes/:id/seats"
              element={<SeatSelectionPage />}
            />

            {/* Admin Showtime Management */}
            <Route element={<ProtectedRoute allowedRole="admin" />}>
              <Route
                path="/admin/showtimes"
                element={<ShowtimeManagementPage />}
              />
              <Route
                path="/admin/showtimes/new"
                element={<AddShowtimePage />}
              />
            </Route>

           {/* Admin Seat Management */}
          <Route element={<ProtectedRoute allowedRole="admin" />}>
            <Route
              path="/admin/seats"
              element={<SeatManagementPage />}
            />
          </Route>

          {/* Admin Counter Payment Management */}
          <Route element={<ProtectedRoute allowedRole="admin" />}>
            <Route
              path="/admin/counter-payments"
              element={<AdminCounterPaymentsPage />}
            />
          </Route>

          {/* Staff pages */}
          <Route element={<ProtectedRoute allowedRole="staff" />}>
            <Route path="/staff" element={<StaffLayout />}>
              <Route path="dashboard" element={<StaffDashboardPage />} />
              <Route path="reservations" element={<StaffReservationsPage />} />
              <Route path="bookings" element={<StaffBookingsPage />} />
              <Route path="counter-payments" element={<StaffCounterPaymentsPage />} />
              <Route path="ticket-validation" element={<StaffTicketValidationPage />} />
            </Route>
          </Route>

        </Routes>
      

      <Footer />
      </main>
    </BrowserRouter>
  );
}

export default App;
