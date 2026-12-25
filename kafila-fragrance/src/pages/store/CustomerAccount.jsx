import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Loader from "../../components/common/Loader";
import { useAuth } from "../../context/AuthContext";
import { isAdminUser } from "../../config/env";
import { getCustomerProfile, updateCustomerProfile } from "../../firebase/firestore";
import { subscribeCustomerOrders } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";

const emptyProfile = { name: "", phone: "", city: "", address: "" };

export default function CustomerAccount() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState(emptyProfile);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!user || isAdminUser(user)) return undefined;
    let active = true;
    getCustomerProfile(user.uid).then((savedProfile) => {
      if (!active) return;
      setProfile({ ...emptyProfile, name: savedProfile?.name || user.displayName || "", phone: savedProfile?.phone || "", city: savedProfile?.city || "", address: savedProfile?.address || "" });
      setLoading(false);
    }).catch((loadError) => {
      if (!active) return;
      setError(loadError.message);
      setLoading(false);
    });
    const unsubscribe = subscribeCustomerOrders(user.uid, setOrders, (subscriptionError) => setError(subscriptionError.message));
    return () => { active = false; unsubscribe(); };
  }, [user]);

  if (authLoading) return <main className="page-main"><Loader label="Checking your account" /></main>;
  if (!user || isAdminUser(user)) return <Navigate to="/auth?next=/account" replace />;

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await updateCustomerProfile(user.uid, profile, user.email || "");
      setNotice("Your delivery details have been saved.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  return <main className="page-main"><section className="page-hero"><div className="container"><p className="eyebrow">YOUR KAFILA ACCOUNT</p><h1>Your details, <em>your orders.</em></h1><p>Keep delivery information close and follow your Kafila orders.</p></div></section><section className="container account-layout">
    {loading ? <Loader label="Loading your account" /> : <><form className="form-card" onSubmit={save}><div className="form-heading"><p className="eyebrow">DELIVERY PROFILE</p><h2>Saved address</h2></div><div className="form-grid"><label className="field-label field-full">Full name<input required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label><label className="field-label">Pakistani phone<input required type="tel" pattern="03[0-9]{9}" placeholder="03XXXXXXXXX" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></label><label className="field-label">City<input required value={profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value })} /></label><label className="field-label field-full">Street address<textarea required rows="3" value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} /></label></div>{error && <p className="inline-notice error-notice" role="alert">{error}</p>}{notice && <p className="inline-notice">{notice}</p>}<button className="button button-gold" disabled={saving}>{saving ? "Saving..." : "Save delivery details"}</button></form>
      <section className="account-orders"><div className="form-heading"><p className="eyebrow">YOUR PURCHASES</p><h2>Order history</h2></div>{orders.length ? orders.map((order) => <article className="account-order" key={order.id}><div><strong>{order.trackingId}</strong><span className={`status-pill status-${order.status?.toLowerCase()}`}>{order.status || "Pending"}</span><small>{order.createdAt?.toDate ? order.createdAt.toDate().toLocaleDateString() : "Recently placed"}</small></div><div><strong>{formatCurrency(order.total)}</strong><Link to={`/track-order?id=${order.trackingId}`}>Track order →</Link></div></article>) : <div className="empty-collection"><h3>No orders yet.</h3><p>Your order tracking numbers will appear here.</p><Link className="button button-outline" to="/shop">Browse fragrances</Link></div>}</section></>}
  </section></main>;
}
