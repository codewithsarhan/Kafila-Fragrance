import { useState } from "react";
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification,
  sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile,
} from "firebase/auth";
import { ArrowRight, KeyRound, MailCheck, Store } from "lucide-react";
import { auth, hasFirebaseConfig } from "../../lib/firebase";
import { brand } from "../../config/brand";

export default function AuthGate({ error: configError = "", user = null }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(configError);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (!hasFirebaseConfig) throw new Error("Firebase is not configured. Add your Firebase web app API key to the environment.");
      const email = form.email.trim().toLowerCase();
      if (mode === "reset") {
        await sendPasswordResetEmail(auth, email);
        setNotice("Password reset instructions have been sent to your email.");
      } else if (mode === "signup") {
        if (!form.name.trim()) throw new Error("Enter your name to create an account.");
        const credential = await createUserWithEmailAndPassword(auth, email, form.password);
        await updateProfile(credential.user, { displayName: form.name.trim() });
        await sendEmailVerification(credential.user);
        setNotice("Check your inbox to verify your email before opening your workspace.");
      } else {
        await signInWithEmailAndPassword(auth, email, form.password);
      }
    } catch (issue) {
      const messages = {
        "auth/invalid-credential": "The email or password is incorrect.",
        "auth/email-already-in-use": "An account already uses this email.",
        "auth/weak-password": "Choose a password with at least six characters.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/popup-closed-by-user": "The Google sign-in window was closed before sign-in completed.",
        "auth/popup-blocked": "Allow pop-ups in your browser and try Google sign-in again.",
      };
      setError(messages[issue.code] || issue.message || "Unable to continue. Try again.");
    } finally { setBusy(false); }
  }

  async function googleSignIn() {
    setError("");
    setBusy(true);
    try {
      if (!hasFirebaseConfig) throw new Error("Firebase is not configured. Add VITE_FIREBASE_API_KEY.");
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (issue) { setError(issue.message || "Google sign-in failed. Try again."); }
    finally { setBusy(false); }
  }

  async function resendVerification() {
    setError("");
    setBusy(true);
    try {
      await sendEmailVerification(user);
      setNotice("A new verification email has been sent.");
    } catch (issue) { setError(issue.message || "Unable to send a verification email."); }
    finally { setBusy(false); }
  }

  async function checkVerification() {
    setError("");
    setBusy(true);
    try {
      await user.reload();
      if (auth.currentUser?.emailVerified) window.location.reload();
      else setError("Your email is not verified yet. Open the verification link and try again.");
    } catch (issue) { setError(issue.message || "Unable to check email verification."); }
    finally { setBusy(false); }
  }

  if (user && !user.emailVerified) return <main className="auth-page">
    <section className="auth-card">
      <div className="brand-emblem"><MailCheck size={23} /></div>
      <p className="eyebrow">{brand.name.toUpperCase()} BUSINESS PLATFORM</p>
      <h1>Verify your email</h1>
      <p className="subtle">We sent a verification link to {user.email}. Verify your address before opening your workspace.</p>
      {notice && <p className="notice success" role="status">{notice}</p>}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form-stack">
        <button className="button primary full" type="button" disabled={busy} onClick={checkVerification}>{busy ? "Checking…" : "I have verified my email"}</button>
        <button className="button secondary full" type="button" disabled={busy} onClick={resendVerification}>Resend verification email</button>
        <button className="text-button" type="button" onClick={() => signOut(auth)}>Sign out</button>
      </div>
    </section>
  </main>;

  return <main className="auth-page">
    <section className="auth-card">
      <div className="brand-emblem"><Store size={23} /></div>
      <p className="eyebrow">{brand.name.toUpperCase()} BUSINESS PLATFORM</p>
      <h1>{mode === "login" ? "Welcome back" : "Build your workspace"}</h1>
      <p className="subtle">A secure workspace for your business operations.</p>
      <div className="auth-switch" role="tablist" aria-label="Account access">
        <button type="button" className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setError(""); setNotice(""); }}>Sign in</button>
        <button type="button" className={mode === "signup" ? "selected" : ""} onClick={() => { setMode("signup"); setError(""); setNotice(""); }}>Create account</button>
      </div>
      <form onSubmit={submit} className="form-stack">
        {mode === "signup" && <label>Your name<input autoComplete="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" /></label>}
        <label>Business email<input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@business.com" /></label>
        {mode !== "reset" && <label>Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength="6" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" /></label>}
        {mode === "login" && <button className="text-button auth-forgot" type="button" onClick={() => { setMode("reset"); setError(""); setNotice(""); }}>Forgot password?</button>}
        {notice && <p className="notice success" role="status">{notice}</p>}
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="button primary full" disabled={busy || !hasFirebaseConfig}><span>{busy ? "Please wait…" : mode === "login" ? "Sign in" : mode === "reset" ? "Send reset link" : "Create account"}</span><ArrowRight size={17} /></button>
      </form>
      {mode === "reset" && <button className="text-button" type="button" onClick={() => { setMode("login"); setError(""); setNotice(""); }}>Back to sign in</button>}
      {mode !== "reset" && <><div className="auth-divider"><span>or</span></div><button className="button secondary full" type="button" disabled={busy || !hasFirebaseConfig} onClick={googleSignIn}>Continue with Google</button></>}
      <p className="auth-foot"><KeyRound size={14} /> Your workspace is private to your account.</p>
    </section>
  </main>;
}
