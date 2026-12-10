
import { useAuth } from "../../context/AuthContext";
import AdminSidebar from "./adminSidebar";
import StaffReservationsPage from "../staff/StaffReservationsPage";
import "./BookingManagementPage.css";

function AdminReservationsPage() {
  const { logout } = useAuth();

  return (
    <div className="admin-page">
      <div className="page-container">
        <div className="admin-layout">
          <AdminSidebar onLogout={logout} />

          <main className="booking-management admin-reservations">
            <StaffReservationsPage />
          </main>
        </div>
      </div>
    </div>
  );
}

export default AdminReservationsPage;
