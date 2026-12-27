import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { isAdminUser } from "../config/env";
import Loader from "../components/common/Loader";

export default function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Verifying access" />;
  if (!user || !isAdminUser(user)) return <Navigate to="/admin/login" replace />;
  return <Outlet />;
}
