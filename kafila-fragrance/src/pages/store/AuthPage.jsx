import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { signInUser, signInWithGoogle, signUpCustomer } from "../../firebase/auth";
import { isAdminUser } from "../../config/env";
import { brand } from "../../config/brand";

export default function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawNext = searchParams.get("next") || "/";
  const nextPath = rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/admin") ? rawNext : "/";
  const orderReason = searchParams.get("reason") === "order";

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!loading && user && !isAdminUser(user)) {
    return <Navigate to={nextPath} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "signup") {
        await signUpCustomer(name, email, password);
      } else {
        await signInUser(email, password);
      }
      navigate(nextPath, { replace: true });
    } catch (err) {
      const messages = {
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/email-already-in-use": "An account already exists with this email. Please sign in.",
        "auth/weak-password": "Password must be at least 6 characters.",
        "auth/invalid-email": "Enter a valid email address.",
      };
      setError(messages[err.code] || err.message || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogle() {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
      navigate(nextPath, { replace: true });
    } catch (err) {
      const messages = {
        "auth/popup-closed-by-user": "Google sign-in popup was closed.",
        "auth/popup-blocked": "Please allow popups and try Google sign-in again.",
      };
      setError(messages[err.code] || err.message || "Google sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14 sm:px-6">
      <div className="gold-card p-7 sm:p-8">
        <div className="text-center">
          <img
            src="/images/kafila-logo.jpg"
            alt="Kafila Fragrance"
            className="mx-auto h-14 w-14 rounded-full border border-[#C8A24A]/50 object-cover"
          />
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">{brand.name}</p>
          <h1 className="mt-1 font-serif-luxury text-3xl font-semibold text-[#F7F4EE]">
            {mode === "login" ? "Customer Sign In" : "Create Account"}
          </h1>
          <p className="mt-2 text-sm text-[#A8A29A]">
            {orderReason
              ? "Sign in or create a customer account to complete your order and track delivery."
              : "Track your orders, save delivery details, and rate delivered fragrances."}
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
          <button
            type="button"
            onClick={() => { setMode("login"); setError(""); }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === "login" ? "bg-[#C8A24A] text-[#0B0B0D]" : "text-[#A8A29A] hover:text-[#F7F4EE]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode("signup"); setError(""); }}
            className={`rounded-lg py-2 text-sm font-semibold transition ${
              mode === "signup" ? "bg-[#C8A24A] text-[#0B0B0D]" : "text-[#A8A29A] hover:text-[#F7F4EE]"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "signup" && (
            <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
              <span>Full Name</span>
              <input
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your full name"
                className="luxury-input"
              />
            </label>
          )}
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Email Address</span>
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="luxury-input"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
            <span>Password</span>
            <input
              required
              type="password"
              minLength={mode === "signup" ? 6 : undefined}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "At least 6 characters" : "Enter your password"}
              className="luxury-input"
            />
          </label>

          {error && (
            <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy} className="btn-gold w-full py-2.5">
            {busy ? "Please wait…" : mode === "login" ? "Sign In" : "Create Customer Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[#6B665F]">
          <span className="h-px flex-1 bg-white/10" />
          OR
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <button type="button" disabled={busy} onClick={handleGoogle} className="btn-outline-luxury w-full py-2.5">
          Continue with Google
        </button>
      </div>
    </div>
  );
}
