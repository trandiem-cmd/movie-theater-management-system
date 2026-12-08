import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

import AdminSidebar from "./adminSidebar";
import StaffCounterPaymentsPage from "../staff/StaffCounterPaymentsPage";

import "./SeatManagementPage.css";

function AdminCounterPaymentsPage() {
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
          <StaffCounterPaymentsPage />
        </div>
      </div>
    </div>
  );
}

export default AdminCounterPaymentsPage;