import { useEffect, useState } from "react";
import { Link, Navigate, Outlet } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isAdminUser } from "../config/env";
import { signOutUser } from "../firebase/auth";
import Loader from "../components/common/Loader";

export default function AdminRoute() {
  const { user, loading } = useAuth();
  const [unauthorized, setUnauthorized] = useState(false);
  const needsSignOut = Boolean(!loading && user && !isAdminUser(user));

  useEffect(() => {
    if (!needsSignOut) return;
    signOutUser()
      .catch(() => {})
      .finally(() => setUnauthorized(true));
  }, [needsSignOut]);

  if (loading) return <div className="min-h-screen bg-[#0B0B0D]"><Loader label="Verifying owner access…" /></div>;

  if (unauthorized || needsSignOut) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0B0D] px-4">
        <div className="gold-card w-full max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">Unauthorized Access</h1>
          <p className="mt-2 text-sm text-[#A8A29A]">
            This area is restricted to the Kafila Fragrance store owner. You have been signed out for security.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link to="/" className="btn-gold">Return to Store</Link>
            <Link to="/admin/login" className="btn-outline-luxury">Owner Sign In</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/admin/login" replace />;
  if (!isAdminUser(user)) return null;
  return <Outlet />;
}
