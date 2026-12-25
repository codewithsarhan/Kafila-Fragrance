import { useState } from "react";
import { brand } from "../../config/brand";
import { useToast } from "../../components/common/Toast";
import { sendMessage } from "../../services/messageService";
import { useAuth } from "../../context/AuthContext";
import { Navigate, Link } from "react-router-dom";
import { isAdminUser } from "../../config/env";

const initialForm = { phone: "", subject: "", message: "" };

export default function ContactOwner() {
  const [form, setForm] = useState(initialForm);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const { user, loading } = useAuth();

  if (loading) return <main className="page-main container"><p>Loading account...</p></main>;
  if (!user) return <Navigate to="/auth?next=/contact" replace state={{ from: "/contact" }} />;
  if (isAdminUser(user)) return <main className="page-main container"><section className="account-admin-block"><h1>Customer messaging is disabled for the business account.</h1><p>Use the admin inbox to review customer messages.</p><Link className="button button-water" to="/admin/messages">Open message inbox</Link></section></main>;

  async function handleSubmit(event) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      await sendMessage({ ...form, name: user.displayName || user.email || "Customer", email: user.email || "", senderUid: user.uid });
      setForm(initialForm);
      toast("Your message has been sent. We'll be in touch soon.");
    } catch (sendError) {
      setError(`Message could not be sent. ${sendError.message}`);
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="page-main">
      <section className="page-hero"><div className="container"><p className="eyebrow">WE'RE HERE FOR YOU</p><h1>Let's <em>talk.</em></h1><p>Questions, a recommendation, or simply a hello—we'd love to hear from you.</p></div></section>
      <section className="container contact-layout">
        <form className="form-card contact-form" onSubmit={handleSubmit}><div className="form-heading"><p className="eyebrow">SEND A NOTE</p><h2>How can we help?</h2></div>
          <div className="form-grid"><p className="contact-signed-in field-full">Sending as <strong>{user.displayName || user.email}</strong></p><label className="field-label field-full">WhatsApp / phone<input required type="tel" pattern="03[0-9]{9}" placeholder="03XXXXXXXXX" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label><label className="field-label field-full">Subject<input required value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} /></label><label className="field-label field-full">Your message<textarea required rows="5" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} /></label></div>
          {error && <p className="inline-notice error-notice" role="alert">{error}</p>}<button className="button button-water" disabled={sending}>{sending ? "Sending..." : "Send message"} <span>→</span></button>
        </form>
        <aside className="contact-aside"><p className="eyebrow">A REAL PERSON, ALWAYS</p><h2>We're just a message away.</h2><p>Reach out directly. We usually reply as soon as we can.</p><a className="contact-link" href={`mailto:${brand.email}`}><span>✉</span><span><small>EMAIL</small><strong>{brand.email}</strong></span><b>↗</b></a><a className="contact-link" href={`tel:${brand.phone}`}><span>⌕</span><span><small>CALL / WHATSAPP</small><strong>{brand.phone}</strong></span><b>↗</b></a><div className="contact-note">A thoughtful answer is part of the Kafila experience.</div></aside>
      </section>
    </main>
  );
}