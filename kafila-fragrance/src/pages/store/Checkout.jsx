import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Check, CheckCircle2, Copy, MessageCircle, Phone } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { useToast } from "../../components/common/Toast";
import Loader from "../../components/common/Loader";
import { getUserProfile, placeOrder } from "../../lib/storefrontData";
import { formatCustomerCode, formatPKR, normalizeWhatsAppNumber } from "../../lib/format";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";
import { brand } from "../../config/brand";

export default function Checkout() {
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, clearCart } = useCart();
  const { settings } = useStoreSettings();
  const toast = useToast();

  const [customer, setCustomer] = useState({ name: "", phone: "", city: "", address: "", note: "" });
  const [selectedKey, setSelectedKey] = useState("");
  const [senderName, setSenderName] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [copied, setCopied] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [placedOrder, setPlacedOrder] = useState(null);

  const enabledMethods = useMemo(() => {
    const pm = settings.paymentMethods || {};
    return [
      { key: "cod", ...(pm.cod || { enabled: true, label: "Cash on Delivery (COD)" }) },
      { key: "easypaisa", ...(pm.easypaisa || { enabled: false, label: "Easypaisa" }) },
      { key: "jazzcash", ...(pm.jazzcash || { enabled: false, label: "JazzCash" }) },
      { key: "bank", ...(pm.bank || { enabled: false, label: "Bank Transfer" }) },
    ].filter((m) => m.enabled);
  }, [settings.paymentMethods]);

  const activeKey = enabledMethods.some((m) => m.key === selectedKey)
    ? selectedKey
    : (enabledMethods[0]?.key || "cod");
  const activeMethod = enabledMethods.find((m) => m.key === activeKey);

  const freeFrom = Number(settings.freeDeliveryMinOrder || 0);
  const deliveryCharge = freeFrom > 0 && subtotal >= freeFrom ? 0 : Number(settings.deliveryCharge || 0);
  const total = subtotal + deliveryCharge;
  const customerCode = user ? formatCustomerCode(user.uid) : "";

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    getUserProfile(user.uid)
      .then((profile) => {
        if (!active) return;
        setCustomer((prev) => ({
          ...prev,
          name: profile?.name || user.displayName || prev.name,
          phone: profile?.phone || prev.phone,
          city: profile?.city || prev.city,
          address: profile?.address || prev.address,
        }));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user]);

  if (authLoading) return <Loader label="Checking your account…" />;
  if (!user) return <Navigate to="/auth?next=/checkout&reason=order" replace />;

  function buildMessageHref(orderRef = "") {
    const ownerPhone = activeMethod?.whatsappNumber || settings.whatsappNumber || brand.phone;
    const waDigits = normalizeWhatsAppNumber(ownerPhone);
    const refText = orderRef || "New Order";
    const text = `Assalam-o-Alaikum, I am sending payment proof for Kafila Fragrance.\nOrder Ref: ${refText}\nCustomer ID: ${customerCode}\nName: ${customer.name || user.displayName || "Customer"}\nMethod: ${activeMethod?.label || activeKey}\nAmount: ${formatPKR(total)}${transactionId ? `\nTx ID: ${transactionId}` : ""}`;
    if (waDigits) return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
    return ownerPhone ? `tel:${ownerPhone}` : "";
  }

  async function copyAccountNumber(number) {
    try {
      await navigator.clipboard.writeText(String(number || ""));
      setCopied(true);
      toast("Account number copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Select and copy the account number manually.", "error");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!items.length || !activeMethod) return;
    setError("");
    setPlacing(true);
    try {
      const created = await placeOrder({
        user,
        customer,
        items,
        paymentMethod: activeMethod.key,
        paymentLabel: activeMethod.label,
        senderName,
        transactionId,
        deliveryCharge,
      });
      clearCart();
      setPlacedOrder(created);
      toast("Order submitted for admin approval!");
    } catch (err) {
      setError(err.message || "Could not place your order. Please try again.");
    } finally {
      setPlacing(false);
    }
  }

  if (placedOrder) {
    const waHref = placedOrder.paymentMethod !== "cod" ? buildMessageHref(placedOrder.orderCode) : "";
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="gold-card p-8 sm:p-10">
          <CheckCircle2 className="mx-auto h-14 w-14 text-[#C8A24A]" />
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Order Received</p>
          <h1 className="mt-2 font-serif-luxury text-3xl font-semibold text-[#F7F4EE]">Pending Admin Approval</h1>
          <p className="mt-3 text-sm text-[#A8A29A]">
            Thank you, {placedOrder.customerName}! Your order has been placed and is waiting for owner confirmation.
          </p>

          <div className="mt-6 grid gap-3 rounded-xl border border-white/10 bg-[#0B0B0D] p-5 text-left sm:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#6B665F]">Order ID</p>
              <p className="font-mono text-base font-bold text-[#DFBC68]">{placedOrder.orderCode}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#6B665F]">Customer ID</p>
              <p className="font-mono text-base font-bold text-[#28A9E0]">{placedOrder.customerCode}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#6B665F]">Payment Method</p>
              <p className="text-sm font-semibold text-[#F7F4EE]">{placedOrder.paymentLabel}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#6B665F]">Total</p>
              <p className="text-sm font-bold text-[#C8A24A]">{formatPKR(placedOrder.total)}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {waHref && (
              <a href={waHref} target="_blank" rel="noreferrer" className="btn-outline-luxury border-[#25D366]/50 text-emerald-300 hover:bg-[#25D366]/10">
                <MessageCircle className="h-4 w-4" /> Send Payment Proof to Owner
              </a>
            )}
            <Link to="/orders" className="btn-gold">Track My Order</Link>
            <Link to="/shop" className="btn-outline-luxury">Continue Shopping</Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="gold-card p-10">
          <h1 className="font-serif-luxury text-3xl text-[#F7F4EE]">Your cart is empty</h1>
          <p className="mt-2 text-sm text-[#A8A29A]">Add a fragrance before heading to checkout.</p>
          <Link to="/shop" className="btn-gold mt-6">Explore Perfumes</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Checkout</p>
        <h1 className="mt-1 font-serif-luxury text-4xl font-semibold text-[#F7F4EE]">Complete Your Order</h1>
        <p className="mt-1 text-xs text-[#A8A29A]">
          Customer ID: <span className="font-mono font-bold text-[#28A9E0]">{customerCode}</span>
        </p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Delivery Details */}
          <section className="gold-card space-y-4 p-6">
            <h2 className="font-serif-luxury text-xl font-semibold text-[#F7F4EE]">1. Delivery Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
                <span>Customer Name *</span>
                <input required value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} placeholder="Full name" className="luxury-input" />
              </label>
              <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
                <span>Phone Number *</span>
                <input required type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} placeholder="03XXXXXXXXX" className="luxury-input" />
              </label>
            </div>
            <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
              <span>City *</span>
              <input required value={customer.city} onChange={(e) => setCustomer({ ...customer, city: e.target.value })} placeholder="e.g. Lahore, Karachi, Islamabad" className="luxury-input" />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
              <span>Full Delivery Address *</span>
              <textarea required rows={3} value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} placeholder="House / flat, street, sector, landmark" className="luxury-input" />
            </label>
            <label className="block space-y-1.5 text-xs font-medium text-[#A8A29A]">
              <span>Order Note (optional)</span>
              <input value={customer.note} onChange={(e) => setCustomer({ ...customer, note: e.target.value })} placeholder="Preferred delivery time or instructions" className="luxury-input" />
            </label>
          </section>

          {/* Payment Methods */}
          <section className="gold-card space-y-4 p-6">
            <h2 className="font-serif-luxury text-xl font-semibold text-[#F7F4EE]">2. Payment Method</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {enabledMethods.map((method) => {
                const isSelected = activeKey === method.key;
                return (
                  <button
                    key={method.key}
                    type="button"
                    onClick={() => { setSelectedKey(method.key); setCopied(false); }}
                    className={`rounded-xl border p-4 text-left transition ${
                      isSelected
                        ? "border-[#C8A24A] bg-[#C8A24A]/10 text-[#F7F4EE]"
                        : "border-white/10 bg-[#0B0B0D] text-[#A8A29A] hover:border-white/25"
                    }`}
                  >
                    <p className="text-sm font-bold text-[#F7F4EE]">{method.label}</p>
                    <p className="mt-1 text-xs text-[#A8A29A]">
                      {method.key === "cod" ? "Pay when your parcel arrives" : "Transfer & share proof with owner"}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeMethod && activeMethod.key !== "cod" && (
              <div className="rounded-xl border border-[#C8A24A]/35 bg-[#0B0B0D] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 text-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C8A24A]">
                      {activeMethod.label} Account Details
                    </p>
                    {activeMethod.bankName && (
                      <p className="text-[#A8A29A]">Bank: <strong className="text-[#F7F4EE]">{activeMethod.bankName}</strong></p>
                    )}
                    <p className="text-[#A8A29A]">Account Title: <strong className="text-[#F7F4EE]">{activeMethod.accountTitle || "Not set yet"}</strong></p>
                    <p className="text-[#A8A29A]">
                      Account / Mobile Number:{" "}
                      <strong className="font-mono text-[#DFBC68]">{activeMethod.accountNumber || "Not set yet"}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {activeMethod.accountNumber && (
                    <button
                      type="button"
                      onClick={() => copyAccountNumber(activeMethod.accountNumber)}
                      className="btn-outline-luxury py-2 text-xs"
                    >
                      {copied ? <><Check className="h-3.5 w-3.5 text-emerald-400" /> Copied!</> : <><Copy className="h-3.5 w-3.5" /> Copy Number</>}
                    </button>
                  )}
                  <a
                    href={buildMessageHref()}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline-luxury border-[#25D366]/50 py-2 text-xs text-emerald-300 hover:bg-[#25D366]/10"
                  >
                    {(activeMethod.whatsappNumber || settings.whatsappNumber) ? (
                      <MessageCircle className="h-3.5 w-3.5" />
                    ) : (
                      <Phone className="h-3.5 w-3.5" />
                    )}
                    Message Owner
                  </a>
                </div>

                <div className="grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs text-[#A8A29A]">
                    <span>Sender Name (optional)</span>
                    <input value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="Account holder name" className="luxury-input" />
                  </label>
                  <label className="block space-y-1 text-xs text-[#A8A29A]">
                    <span>Transaction ID (optional)</span>
                    <input value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="e.g. TRX123456" className="luxury-input" />
                  </label>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-1">
          <div className="gold-card sticky top-24 space-y-4 p-6">
            <h2 className="font-serif-luxury text-xl font-semibold text-[#F7F4EE]">Order Summary</h2>
            <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
              {items.map((item) => {
                const img = item.imageUrl ? optimizeCloudinaryUrl(item.imageUrl, 120) : "";
                return (
                  <li key={item.id} className="flex items-center gap-3 text-sm">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#0B0B0D]">
                      {img ? (
                        <img src={img} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif-luxury text-lg text-[#C8A24A]/40">K</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#F7F4EE]">{item.name}</p>
                      <p className="text-xs text-[#A8A29A]">Qty {item.quantity} × {formatPKR(item.price)}</p>
                    </div>
                    <strong className="text-xs text-[#C8A24A]">{formatPKR(item.price * item.quantity)}</strong>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between text-[#A8A29A]">
                <span>Subtotal</span>
                <span>{formatPKR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#A8A29A]">
                <span>Delivery</span>
                <span>{deliveryCharge === 0 ? "Free" : formatPKR(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold text-[#F7F4EE]">
                <span>Total</span>
                <span className="text-[#C8A24A]">{formatPKR(total)}</span>
              </div>
            </div>

            {error && (
              <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300" role="alert">
                {error}
              </p>
            )}

            <button type="submit" disabled={placing || enabledMethods.length === 0} className="btn-gold w-full py-3">
              {placing ? "Placing Order…" : `Place Order — ${formatPKR(total)}`}
            </button>
            <p className="text-center text-[11px] text-[#6B665F]">
              Your order starts as Pending until confirmed by Kafila Fragrance.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
