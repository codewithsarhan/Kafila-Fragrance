import { useState } from "react";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { auth } from "../../lib/firebase";
import { isAdminUser } from "../../config/env";
import Loader from "../../components/common/Loader";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (isAdminUser(credential.user)) {
        navigate("/admin", { replace: true });
      } else {
        await signOut(auth);
        setError("This account does not have admin access.");
      }
    } catch (issue) {
      setError(issue?.message || "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="loading-screen" style={{ maxWidth: 420, margin: "0 auto" }}>
      <h1>Admin sign in</h1>
      <form onSubmit={handleSubmit} style={{ width: "100%", display: "grid", gap: 12 }}>
        <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="button primary" type="submit" disabled={busy}>{busy ? <Loader label="Signing in" /> : "Sign in"}</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
