import { useState } from "react";
import { Link, Outlet } from "react-router-dom";
import Navbar from "../components/common/Navbar";
import Footer from "../components/common/Footer";
import CartDrawer from "../components/store/CartDrawer";
import WhatsAppButton from "../components/store/WhatsAppButton";
import { useAuth } from "../context/AuthContext";
import { isAdminUser } from "../config/env";

export default function StoreLayout() {
  const [cartOpen, setCartOpen] = useState(false);
  const { user } = useAuth();
  const isAdmin = isAdminUser(user);
  return (
    <div className="store-shell">
      <Navbar onCartOpen={() => { if (!isAdmin) setCartOpen(true); }} />
      {isAdmin && <div className="admin-store-notice"><span>Business account detected. Shopping and customer messaging are disabled.</span><Link className="button button-water" to="/admin">Return to admin</Link></div>}
      <Outlet />
      {!isAdmin && <Footer />}
      {!isAdmin && <WhatsAppButton />}
      {!isAdmin && <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />}
    </div>
  );
}