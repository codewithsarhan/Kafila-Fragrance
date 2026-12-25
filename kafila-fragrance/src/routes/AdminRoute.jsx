import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { adminUid } from "../config/env";
import Loader from "../components/common/Loader";

export default function AdminRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Verifying access" />;
  if (!user) return <Navigate to="/auth" replace />;
  if (!adminUid || user.uid !== adminUid) return <Navigate to="/" replace />;
  return <Outlet />;
}