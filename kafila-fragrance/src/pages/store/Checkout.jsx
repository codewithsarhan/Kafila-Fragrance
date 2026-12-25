import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useCart } from "../../context/CartContext";
import Loader from "../../components/common/Loader";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { useToast } from "../../components/common/Toast";
import { uploadImage } from "../../services/cloudinaryService";
import { createOrder } from "../../services/orderService";
import { generateTrackingId } from "../../utils/generateTrackingId";
import { formatCurrency } from "../../utils/formatCurrency";
import { getCartTotals } from "../../utils/pricing";
import { getProductImageUrl } from "../../utils/productImage";
import { useAuth } from "../../context/AuthContext";
import { isAdminUser } from "../../config/env";
import { getCustomerProfile } from "../../firebase/firestore";

const initialCustomer = { customerName: "", phone: "", email: "", city: "", address: "", notes: "" };

export default function Checkout() {
  const { items, clearCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const { settings, loading: settingsLoading, error: settingsError } = useStoreSettings();
  const [customer, setCustomer] = useState(initialCustomer);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [provider, setProvider] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [trackingId, setTrackingId] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const toast = useToast();

  const onlineMethods = useMemo(() => (settings.onlineMethods || []).filter((method) => method.enabled), [settings.onlineMethods]);
  const selectedPaymentMethod = paymentMethod || (settings.codEnabled ? "COD" : "ONLINE");
  const liveTotals = getCartTotals(items, 0, settings.taxPercent);
  const deliveryCharge = settings.freeDeliveryMinOrder > 0 && liveTotals.subtotal >= settings.freeDeliveryMinOrder
    ? 0
    : Number(settings.deliveryCharge) || 0;
  const totals = getCartTotals(items, deliveryCharge, settings.taxPercent);
  const taxAmount = totals.taxAmount;
  const total = totals.total;
  const selectedProviderLabel = provider || onlineMethods[0]?.label || "";
  const selectedProvider = onlineMethods.find((method) => method.label === selectedProviderLabel);

  useEffect(() => {
    if (!user || isAdminUser(user)) {
      return;
    }
    let active = true;
    getCustomerProfile(user.uid).then((profile) => {
      if (!active) return;
      setCustomer((current) => ({
        ...current,
        customerName: profile?.name || user.displayName || current.customerName,
        phone: profile?.phone || current.phone,
        city: profile?.city || current.city,
        address: profile?.address || current.address,
        email: user.email || current.email,
      }));
      setProfileLoading(false);
    }).catch((profileError) => {
      if (!active) return;
      setError(`Could not load your saved delivery details. ${profileError.message}`);
      setProfileLoading(false);
    });
    return () => { active = false; };
  }, [user]);

  function updateCustomer(event) {
    setCustomer({ ...customer, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!user || isAdminUser(user) || !items.length || settingsLoading || settingsError) return;
    if (selectedPaymentMethod === "ONLINE" && (!selectedProvider || !transactionId.trim())) {
      setError("Choose an available payment account and enter your transaction ID.");
      return;
    }

    setPlacing(true);
    setError("");
    try {
      const paymentProofUrl = proofFile ? await uploadImage(proofFile, "kafila-payment-proofs") : "";
      const newTrackingId = generateTrackingId();
      await createOrder({
        trackingId: newTrackingId,
        userId: user.uid,
        customerEmail: user.email || "",
        ...customer,
        email: user.email || customer.email.trim(),
        items: totals.lines.map(({ id, name, size, price, discountType, discountValue, discountAmount, unitPrice, taxPercent, lineSubtotal, lineTax, quantity, imageUrl }) => ({
          id, name, size, price, discountType, discountValue, discountAmount, unitPrice, taxPercent, lineSubtotal, lineTax, quantity,
          imageUrl: getProductImageUrl({ name, imageUrl }),
        })),
        subtotal: totals.subtotal,
        deliveryCharge,
        taxAmount,
        total,
        paymentMethod: selectedPaymentMethod,
        onlineProvider: selectedPaymentMethod === "ONLINE" ? selectedProviderLabel : "",
        transactionId: selectedPaymentMethod === "ONLINE" ? transactionId.trim() : "",
        paymentProofUrl,
        status: "Pending",
        adminNote: "",
      });
      clearCart();
      setTrackingId(newTrackingId);
      toast("Your order has been placed.");
    } catch (orderError) {
      setError(`We couldn't place your order. ${orderError.message}`);
    } finally {
      setPlacing(false);
    }
  }

  async function copyTrackingId() {
    try {
      await navigator.clipboard.writeText(trackingId);
      toast("Tracking number copied.");
    } catch {
      setError("Copy isn't available in this browser. Select and copy the tracking number.");
    }
  }

  if (trackingId) {
    return (
      <main className="page-main">
        <section className="container order-success">
          <div className="success-seal">✓</div><p className="eyebrow">THANK YOU FOR CHOOSING KAFILA</p><h1>Your order is <em>in good hands.</em></h1><p>We have received your order. Save your tracking number to check its status at any time.</p>
          <div className="tracking-copy-card"><span>YOUR TRACKING NUMBER</span><strong>{trackingId}</strong><button className="button button-outline" onClick={copyTrackingId}>Copy number</button></div>
          <Link className="button button-gold" to={`/track-order?id=${trackingId}`}>Track your order <span>→</span></Link>
        </section>
      </main>
    );
  }

  if (authLoading) return <main className="page-main"><Loader label="Checking your account" /></main>;
  if (!user) return <Navigate to="/auth?next=/checkout&required=order" replace state={{ from: "/checkout" }} />;
  if (isAdminUser(user)) return <Navigate to="/admin" replace />;

  return (
    <main className="page-main">
      <section className="page-hero checkout-hero"><div className="container"><p className="eyebrow">ALMOST YOURS</p><h1>Make it <em>official.</em></h1><p>Thoughtful details make a thoughtful delivery.</p></div></section>
      {!items.length ? <section className="container empty-collection"><h2>Your bag is empty.</h2><p>Find a fragrance worth bringing home.</p><Link className="button button-water" to="/shop">Explore the collection</Link></section> :
        <form className="container checkout-layout" onSubmit={handleSubmit}>
          <div className="checkout-main">
            <section className="form-card"><div className="checkout-step"><span>01</span><div><h2>Delivery details</h2><p>Where should we send your fragrance?</p></div></div>
              <div className="form-grid"><label className="field-label field-full">Full name<input required name="customerName" value={customer.customerName} onChange={updateCustomer} autoComplete="name" /></label><label className="field-label">Phone number<input required name="phone" type="tel" pattern="03[0-9]{9}" placeholder="03XXXXXXXXX" value={customer.phone} onChange={updateCustomer} autoComplete="tel" /></label><label className="field-label">Email<input readOnly type="email" value={user.email || ""} autoComplete="email" /></label><label className="field-label field-full">City<input required name="city" value={customer.city} onChange={updateCustomer} autoComplete="address-level2" /></label><label className="field-label field-full">Full street address<textarea required name="address" rows="3" value={customer.address} onChange={updateCustomer} autoComplete="street-address" /></label><label className="field-label field-full">Order note <span className="optional">(optional)</span><textarea name="notes" rows="2" value={customer.notes} onChange={updateCustomer} placeholder="Anything we should know?" /></label></div>
            </section>
            <section className="form-card"><div className="checkout-step"><span>02</span><div><h2>Payment method</h2><p>Choose how you'd like to pay.</p></div></div>
              <div className="payment-options">
                {settings.codEnabled && <label className={`payment-option ${selectedPaymentMethod === "COD" ? "selected" : ""}`}><input type="radio" name="paymentMethod" value="COD" checked={selectedPaymentMethod === "COD"} onChange={() => setPaymentMethod("COD")} /><span><b>Cash on delivery</b><small>Pay when your order arrives</small></span><i>⌂</i></label>}
                {settings.onlinePaymentEnabled && onlineMethods.length > 0 && <label className={`payment-option ${selectedPaymentMethod === "ONLINE" ? "selected" : ""}`}><input type="radio" name="paymentMethod" value="ONLINE" checked={selectedPaymentMethod === "ONLINE"} onChange={() => { setPaymentMethod("ONLINE"); setProvider((current) => current || onlineMethods[0]?.label || ""); }} /><span><b>Online payment</b><small>JazzCash, EasyPaisa or bank transfer</small></span><i>◇</i></label>}
              </div>
              {selectedPaymentMethod === "ONLINE" && settings.onlinePaymentEnabled && onlineMethods.length > 0 && <div className="online-payment-details">
                <label className="field-label">Pay using<select value={selectedProviderLabel} onChange={(event) => setProvider(event.target.value)} required>{onlineMethods.map((method, index) => <option key={`${method.label}-${index}`} value={method.label}>{method.label}</option>)}</select></label>
                {selectedProvider && <div className="account-details"><span>PAYMENT DETAILS</span><p><b>Account title</b> {selectedProvider.accountTitle || "—"}</p><p><b>Account number</b> {selectedProvider.accountNumber || "—"}</p>{selectedProvider.bankName && <p><b>Bank</b> {selectedProvider.bankName}</p>}</div>}
                <label className="field-label">Transaction ID<input required value={transactionId} onChange={(event) => setTransactionId(event.target.value)} autoComplete="off" /></label>
                <label className="field-label">Payment receipt <span className="optional">(optional)</span><input type="file" accept="image/*" onChange={(event) => setProofFile(event.target.files?.[0] || null)} />{proofFile && <small className="file-selected">{proofFile.name}</small>}</label>
              </div>}
              {!settings.codEnabled && !(settings.onlinePaymentEnabled && onlineMethods.length > 0) && <p className="inline-notice error-notice">Online checkout is not yet configured. Please contact the store.</p>}
            </section>
          </div>
          <aside className="checkout-summary"><p className="eyebrow">YOUR ORDER</p><h2>Order summary</h2><div className="checkout-items">{totals.lines.map((item) => <div className="checkout-item" key={item.id}><div className="checkout-item-thumb">{getProductImageUrl(item) && <img src={getProductImageUrl(item)} alt="" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}<span>{item.quantity}</span></div><div><strong>{item.name}</strong><small>{item.size} · {item.taxPercent}% tax</small>{item.discountAmount > 0 && <small className="discount-inline">−{formatCurrency(item.discountAmount)} each</small>}</div><strong>{formatCurrency(item.lineSubtotal)}</strong></div>)}</div><div className="summary-rows"><div><span>Subtotal after discounts</span><strong>{formatCurrency(totals.subtotal)}</strong></div><div><span>Delivery</span><strong>{settingsLoading ? "Calculating..." : deliveryCharge === 0 ? "Complimentary" : formatCurrency(deliveryCharge)}</strong></div><div><span>Product taxes</span><strong>{settingsLoading ? "Calculating..." : formatCurrency(taxAmount)}</strong></div></div><div className="summary-total"><span>Total</span><strong>{settingsLoading ? "Calculating..." : formatCurrency(total)}</strong></div>
            {settingsLoading && <p className="inline-notice">Loading your store's current delivery and tax settings...</p>}
            {settingsError && <p className="inline-notice error-notice" role="alert">Checkout totals are unavailable: {settingsError}</p>}
            {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
            <button type="submit" className="button button-water button-full" disabled={placing || profileLoading || settingsLoading || Boolean(settingsError) || (!settings.codEnabled && !(settings.onlinePaymentEnabled && onlineMethods.length > 0))}>{placing ? "Placing your order..." : "Place order"} <span>→</span></button><p className="checkout-privacy">Your details are only used to fulfil your order.</p>
          </aside>
        </form>}
    </main>
  );
}