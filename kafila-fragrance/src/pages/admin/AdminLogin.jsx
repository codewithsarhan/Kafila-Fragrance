import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { signInUser, signOutUser } from "../../firebase/auth";
import { isAdminUser } from "../../config/env";
import { brand } from "../../config/brand";

export default function AdminLogin() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!loading && user && isAdminUser(user)) {
    return <Navigate to="/admin" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const credential = await signInUser(email, password);
      if (!isAdminUser(credential.user)) {
        await signOutUser();
        setError("Unauthorized account. This login is restricted to the store owner.");
        return;
      }
      navigate("/admin", { replace: true });
    } catch (err) {
      const messages = {
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Too many attempts. Please wait a moment and try again.",
      };
      setError(messages[err.code] || err.message || "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0D] px-4 py-12 text-[#F7F4EE]">
      <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#A8A29A] transition hover:text-[#DFBC68]">
        <ArrowLeft className="h-4 w-4" /> Back to {brand.name}
      </Link>

      <div className="gold-card w-full max-w-sm p-7 sm:p-8">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#C8A24A]/40 bg-[#C8A24A]/10 text-[#C8A24A]">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Owner Access Only</p>
          <h1 className="mt-1 font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">Admin Sign In</h1>
          <p className="mt-1.5 text-xs text-[#A8A29A]">Restricted to the authorized Kafila Fragrance owner account.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Email</span>
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@email.com"
              className="luxury-input"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Password</span>
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="luxury-input"
            />
          </label>

          {error && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-gold w-full py-2.5">
            {busy ? "Verifying…" : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
