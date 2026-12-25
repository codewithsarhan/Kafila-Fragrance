import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import OrderAlertBell from "../components/admin/OrderAlertBell";
import KafilaCrest from "../components/common/KafilaCrest";
import { signOutUser } from "../firebase/auth";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/common/Toast";

const navigation = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/products", label: "Products" },
  { to: "/admin/orders", label: "Orders" },
  { to: "/admin/settings", label: "Store settings" },
  { to: "/admin/messages", label: "Messages" },
];

export default function AdminLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  async function handleSignOut() {
    try {
      await signOutUser();
      navigate("/auth", { replace: true });
    } catch (error) {
      toast(`Sign out failed: ${error.message}`, "error");
    }
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <KafilaCrest to="/admin" size="small" className="admin-brand" />
        <p className="admin-nav-label">WORKSPACE</p>
        <nav>{navigation.map((item) => <NavLink key={item.to} to={item.to} end={item.end}><span className="nav-indicator" />{item.label}</NavLink>)}</nav>
        <div className="admin-sidebar-bottom"><span className="admin-user-dot" /><span><b>Business administrator</b><small>{user?.email}</small></span><button aria-label="Sign out" onClick={handleSignOut}><LogOut size={15} /></button></div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar"><div><p className="eyebrow">KAFILA FRAGRANCE</p><span>Store management</span></div><div className="admin-top-actions"><OrderAlertBell /><a className="view-store-link" href="/" target="_blank" rel="noreferrer">View store ↗</a></div></header>
        <main className="admin-content"><Outlet /></main>
      </div>
    </div>
  );
}