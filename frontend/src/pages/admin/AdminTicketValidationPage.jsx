import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

import AdminSidebar from "./adminSidebar";
import StaffTicketValidationPage from "../staff/StaffTicketValidationPage";

import "./SeatManagementPage.css";

function AdminTicketValidationPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <div className="seat-admin-page">
      <div className="seat-admin-layout">
        <AdminSidebar onLogout={handleLogout} />

        <div className="seat-admin-content">
          <StaffTicketValidationPage />
        </div>
      </div>
    </div>
  );
}

export default AdminTicketValidationPage;