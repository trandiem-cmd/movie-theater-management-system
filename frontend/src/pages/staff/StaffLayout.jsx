import { Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import StaffSidebar from "./StaffSidebar";
import "./StaffLayout.css";

function StaffLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return (
    <div className="staff-layout">
      <StaffSidebar onLogout={handleLogout} />

      <div className="staff-main-content">
        <Outlet />
      </div>
    </div>
  );
}

export default StaffLayout;