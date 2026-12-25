import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from "lucide-react";
import { Navigate, Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import KafilaCrest from "../../components/common/KafilaCrest";
import { useAuth } from "../../context/AuthContext";
import { signInUser, signUpCustomer } from "../../firebase/auth";
import { adminUid } from "../../config/env";
import { brand } from "../../config/brand";

const isAdminEmail = (email) => email.trim().toLowerCase() === brand.email.toLowerCase();

export default function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get("next") || location.state?.from || "/";
  const customerDestination = nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/admin") ? nextPath : "/";
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!loading && user) {
    return <Navigate to={user.uid === adminUid ? "/admin" : customerDestination} replace />;
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
    setPassword("");
  }

  async function submit(event) {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    setSubmitting(true);
    setError("");

    try {
      if (mode === "signup") {
        const customer = await signUpCustomer(name, normalizedEmail, password);
        navigate(customer.uid === adminUid ? "/admin" : customerDestination, { replace: true });
        return;
      }

      const credential = await signInUser(normalizedEmail, password);
      navigate(credential.user.uid === adminUid ? "/admin" : customerDestination, { replace: true });
    } catch (authError) {
      if (mode === "login" && authError.code === "auth/user-not-found" && !isAdminEmail(normalizedEmail)) {
        setMode("signup");
        setEmail(normalizedEmail);
        setError("No account found for that email. Create your customer account below.");
      } else if (isAdminEmail(normalizedEmail) && mode === "login" && ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(authError.code)) {
        setError("Incorrect admin password. Please try again.");
      } else {
        setError(authError.message || "We couldn't complete that request. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-ambient auth-ambient-gold" />
      <div className="auth-ambient auth-ambient-blue" />
      <Link to="/" className="auth-back-link">← Back to the collection</Link>
      <motion.section
        className="auth-card"
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.2, 0.75, 0.25, 1] }}
      >
        <KafilaCrest to="/" size="large" className="auth-brand" />
        <div className="auth-intro">
          <span className="auth-pretitle"><Sparkles size={13} /> YOUR KAFILA ACCOUNT</span>
          <h1>{mode === "login" ? <>Welcome <em>back.</em></> : <>Make it <em>yours.</em></>}</h1>
          <p>{searchParams.get("required") === "order" ? "Please log in or create an account to place an order." : mode === "login" ? "Sign in to pick up where your next signature scent begins." : "Create your account for a more personal Kafila experience."}</p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => changeMode("login")}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => changeMode("signup")}>Create account</button>
          <motion.span className="auth-tab-indicator" animate={{ x: mode === "login" ? "0%" : "100%" }} transition={{ type: "spring", stiffness: 340, damping: 32 }} />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.form
            key={mode}
            className="auth-form"
            onSubmit={submit}
            initial={{ opacity: 0, x: mode === "login" ? -12 : 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: mode === "login" ? 12 : -12 }}
            transition={{ duration: 0.2 }}
          >
            {mode === "signup" && <label className="auth-label">Full name<input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="How should we address you?" /></label>}
            <label className="auth-label">Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
            <label className="auth-label">Password<span className="auth-password-field"><input required type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 6 : undefined} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === "signup" ? "At least 6 characters" : "Enter your password"} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
            {mode === "signup" && isAdminEmail(email) && <p className="auth-inline-note"><ShieldCheck size={14} /> This address is reserved for the Kafila administrator.</p>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="button button-gold auth-submit" disabled={submitting || (mode === "signup" && isAdminEmail(email))}>
              {submitting ? "One moment..." : mode === "login" ? "Sign in to Kafila" : "Create my account"} <ArrowRight size={16} />
            </button>
          </motion.form>
        </AnimatePresence>

        <div className="auth-divider"><span />OR<span /></div>
        <Link className="auth-guest-link" to="/shop">Continue browsing as a guest <ArrowRight size={14} /></Link>
        <p className="auth-privacy">Your details stay with Kafila and are used to support your orders.</p>
      </motion.section>
    </main>
  );
}
