import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { LogOut, Menu, ShoppingBag, UserRound, X } from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { signOutUser } from "../../firebase/auth";
import { useToast } from "./Toast";
import { isAdminUser } from "../../config/env";
import { brand } from "../../config/brand";

const navItems = [
  { to: "/", label: "Home", end: true },
  { to: "/shop", label: "Shop" },
  { to: "/orders", label: "My Orders" },
];

export default function Navbar({ onCartOpen }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { count } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const admin = isAdminUser(user);

  async function handleSignOut() {
    try {
      await signOutUser();
      setMenuOpen(false);
      toast("Signed out successfully.");
      navigate("/");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0B0D]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <img
            src="/images/kafila-logo.jpg"
            alt="Kafila Fragrance"
            className="h-9 w-9 shrink-0 rounded-full border border-[#C8A24A]/50 object-cover"
          />
          <div className="min-w-0 leading-tight">
            <span className="font-serif-luxury block truncate text-base font-semibold tracking-wide text-[#F7F4EE]">
              {brand.name}
            </span>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">
              Luxury Perfumes
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-[#C8A24A]/15 text-[#DFBC68]"
                    : "text-[#A8A29A] hover:bg-white/5 hover:text-[#F7F4EE]"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCartOpen}
            className="relative inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141418] px-3 py-2 text-sm font-medium text-[#F7F4EE] transition hover:border-[#C8A24A]/50"
            aria-label={`Open cart (${count} items)`}
          >
            <ShoppingBag className="h-4 w-4 text-[#C8A24A]" />
            <span className="hidden sm:inline">Cart</span>
            {count > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C8A24A] px-1 text-[11px] font-bold text-[#0B0B0D]">
                {count}
              </span>
            )}
          </button>

          {user && !admin ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                to="/account"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#141418] px-3 py-2 text-sm font-medium text-[#F7F4EE] transition hover:border-[#C8A24A]/50"
              >
                <UserRound className="h-4 w-4 text-[#C8A24A]" />
                <span className="max-w-28 truncate">{user.displayName || user.email?.split("@")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#141418] text-[#A8A29A] transition hover:border-white/25 hover:text-[#F7F4EE]"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : user && admin ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-[#141418] px-3 py-2 text-sm text-[#A8A29A] transition hover:text-[#F7F4EE] sm:inline-flex"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          ) : (
            <Link
              to="/auth"
              className="hidden items-center gap-1.5 rounded-lg border border-[#C8A24A]/40 bg-[#C8A24A]/10 px-3.5 py-2 text-sm font-semibold text-[#DFBC68] transition hover:bg-[#C8A24A]/20 sm:inline-flex"
            >
              <UserRound className="h-4 w-4" />
              <span>Account</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#141418] text-[#F7F4EE] md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-white/10 bg-[#141418] px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive ? "bg-[#C8A24A]/15 text-[#DFBC68]" : "text-[#F7F4EE]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            {user && !admin ? (
              <>
                <Link to="/account" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-[#F7F4EE]">
                  My Account
                </Link>
                <button type="button" onClick={handleSignOut} className="rounded-lg px-3 py-2.5 text-left text-sm text-[#A8A29A]">
                  Sign out
                </button>
              </>
            ) : !user ? (
              <Link to="/auth" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#DFBC68]">
                Sign in / Create Account
              </Link>
            ) : (
              <button type="button" onClick={handleSignOut} className="rounded-lg px-3 py-2.5 text-left text-sm text-[#A8A29A]">
                Sign out
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
