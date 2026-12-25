import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "./Toast";
import { adminUid } from "../../config/env";
import KafilaCrest from "./KafilaCrest";

const links = [
  { to: "/", label: "Home", end: true },
  { to: "/shop", label: "The collection" },
  { to: "/#signature-duo", label: "Signature duo" },
  { to: "/track-order", label: "Track order" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar({ onCartOpen }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const isAdmin = user?.uid === adminUid;

  useEffect(() => {
    function updateScrolled() {
      setScrolled(window.scrollY > 24);
    }
    updateScrolled();
    window.addEventListener("scroll", updateScrolled, { passive: true });
    return () => window.removeEventListener("scroll", updateScrolled);
  }, []);

  async function handleSignOut() {
    try {
      const { signOutUser } = await import("../../firebase/auth");
      await signOutUser();
      setAccountOpen(false);
      toast("You have been signed out.");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="header-inner container">
        <KafilaCrest className="navbar-brand" />
        <nav className={`main-nav ${menuOpen ? "is-open" : ""}`} aria-label="Main navigation">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>
              {link.label}
            </NavLink>
          ))}
          {!isAdmin && <button className="mobile-cart-link" type="button" onClick={() => { setMenuOpen(false); onCartOpen(); }}>
            Bag <span>{count}</span>
          </button>}
        </nav>
        <div className="header-actions">
          {!isAdmin && <button className="icon-button bag-button" type="button" onClick={onCartOpen} aria-label={`Open bag, ${count} items`}>
            <ShoppingBag size={18} strokeWidth={1.5} />
            <span>Bag</span><b>{count}</b>
          </button>}
          {user ? (
            <div className="account-menu">
              <button className={`account-trigger ${accountOpen ? "active" : ""}`} type="button" onClick={() => setAccountOpen(!accountOpen)} aria-expanded={accountOpen}>
                <span className="account-avatar"><UserRound size={15} /></span>
                <span className="account-name">{user.displayName || user.email?.split("@")[0] || "My account"}</span>
                <ChevronDown size={13} />
              </button>
              {accountOpen && <div className="account-dropdown">
                <span className="account-email">{user.email}</span>
                <Link to={isAdmin ? "/admin" : "/account"} onClick={() => setAccountOpen(false)}>{isAdmin ? "Business management" : "My account & orders"}</Link>
                <button type="button" onClick={handleSignOut}><LogOut size={14} /> Sign out</button>
              </div>}
            </div>
          ) : <Link className="sign-in-link" to="/auth" state={{ from: `${location.pathname}${location.search}` }}><UserRound size={16} /><span>Sign in</span></Link>}
          <button className="menu-toggle" type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}