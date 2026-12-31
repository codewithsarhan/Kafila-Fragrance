import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Clock, Package, Star, Truck, XCircle } from "lucide-react";
import Loader from "../../components/common/Loader";
import { useAuth } from "../../context/AuthContext";
import { subscribeAllReviews, subscribeCustomerOrders, submitVerifiedReview } from "../../lib/storefrontData";
import { formatDate, formatPKR } from "../../lib/format";
import { useToast } from "../../components/common/Toast";

const STEPS = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "packing", label: "Packing", icon: Package },
  { key: "out_for_delivery", label: "Out for Delivery", icon: Truck },
  { key: "delivered", label: "Delivered", icon: Check },
];

function StatusTracker({ status, eta, adminNote }) {
  if (status === "rejected") {
    return (
      <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-200">
        <div className="flex items-center gap-2 font-semibold text-red-300">
          <XCircle className="h-4 w-4" /> Order Rejected
        </div>
        {adminNote && <p className="mt-1 text-xs text-red-200/90">Note from owner: {adminNote}</p>}
      </div>
    );
  }

  const activeIndex = Math.max(0, STEPS.findIndex((step) => step.key === status));
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const reached = index <= activeIndex;
          return (
            <div key={step.key} className="flex flex-col items-center gap-1.5 text-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full border text-xs transition ${
                  reached
                    ? "border-[#C8A24A] bg-[#C8A24A]/20 text-[#DFBC68]"
                    : "border-white/10 bg-[#0B0B0D] text-[#6B665F]"
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <span className={`text-[10px] font-semibold sm:text-xs ${reached ? "text-[#F7F4EE]" : "text-[#6B665F]"}`}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0B0B0D] px-3.5 py-2 text-xs">
        <span className="text-[#A8A29A]">
          {status === "pending" && "Pending admin approval"}
          {status === "packing" && "Owner approved your order — packing in progress"}
          {status === "out_for_delivery" && "Out for delivery with rider"}
          {status === "delivered" && "Delivered — you can now rate your fragrances"}
        </span>
        {eta && (
          <span className="font-semibold text-[#28A9E0]">ETA: {eta}</span>
        )}
      </div>
      {adminNote && (
        <p className="text-xs text-[#A8A29A]">Owner note: <span className="text-[#F7F4EE]">{adminNote}</span></p>
      )}
    </div>
  );
}

function ReviewForm({ order, item, user, existingReview, onSubmitted }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  if (existingReview) {
    return (
      <div className="mt-2 rounded-lg border border-[#C8A24A]/25 bg-[#0B0B0D] p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#DFBC68]">Your verified review</span>
          <span className="inline-flex items-center gap-0.5">
            {Array.from({ length: 5 }, (_, idx) => (
              <Star key={idx} className={`h-3.5 w-3.5 ${idx < existingReview.rating ? "fill-[#C8A24A] text-[#C8A24A]" : "text-white/15"}`} />
            ))}
          </span>
        </div>
        {existingReview.comment && <p className="mt-1 text-[#A8A29A]">{existingReview.comment}</p>}
      </div>
    );
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await submitVerifiedReview({
        orderId: order.id,
        orderCode: order.orderCode,
        productId: item.productId,
        productName: item.name,
        user,
        rating,
        comment,
      });
      toast("Thank you! Your review has been published.");
      onSubmitted?.();
    } catch (err) {
      toast(err.message || "Could not submit review.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 space-y-2.5 rounded-lg border border-white/10 bg-[#0B0B0D] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#F7F4EE]">Rate {item.name}</span>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              aria-label={`Rate ${star} star`}
              className="p-0.5"
            >
              <Star className={`h-4 w-4 ${star <= rating ? "fill-[#C8A24A] text-[#C8A24A]" : "text-white/25"}`} />
            </button>
          ))}
        </div>
      </div>
      <textarea
        rows={2}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Share your thoughts on scent, lasting, and packaging…"
        className="luxury-input text-xs"
      />
      <button type="submit" disabled={saving} className="btn-gold px-4 py-1.5 text-xs">
        {saving ? "Submitting…" : "Submit Review"}
      </button>
    </form>
  );
}

export default function CustomerOrders() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return undefined;
    const stopOrders = subscribeCustomerOrders(
      user.uid,
      (items) => {
        setOrders(items);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    const stopReviews = subscribeAllReviews(setReviews, () => {});
    return () => {
      stopOrders();
      stopReviews();
    };
  }, [user]);

  const reviewsByKey = useMemo(() => {
    const map = new Map();
    reviews.forEach((r) => {
      if (r.orderId && r.productId) map.set(`${r.orderId}_${r.productId}`, r);
    });
    return map;
  }, [reviews]);

  if (authLoading) return <Loader label="Loading account…" />;

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="gold-card p-10">
          <Package className="mx-auto h-10 w-10 text-[#C8A24A]" />
          <h1 className="mt-4 font-serif-luxury text-3xl text-[#F7F4EE]">Track Your Orders</h1>
          <p className="mt-2 text-sm text-[#A8A29A]">
            Sign in to view your order status, delivery ETA, and leave verified reviews on delivered fragrances.
          </p>
          <Link to="/auth?next=/orders" className="btn-gold mt-6">Sign In to View Orders</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Order History</p>
          <h1 className="mt-1 font-serif-luxury text-4xl font-semibold text-[#F7F4EE]">My Orders</h1>
        </div>
        <Link to="/shop" className="btn-outline-luxury text-xs">Shop More</Link>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <Loader label="Fetching your orders…" />
      ) : orders.length === 0 ? (
        <div className="gold-card p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-[#C8A24A]/50" />
          <h2 className="mt-3 font-serif-luxury text-2xl text-[#F7F4EE]">No orders yet</h2>
          <p className="mt-2 text-sm text-[#A8A29A]">Once you place an order, you can track every step right here.</p>
          <Link to="/shop" className="btn-gold mt-6">Explore Perfumes</Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => (
            <article key={order.id} className="gold-card space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold text-[#DFBC68]">{order.orderCode}</span>
                    <span className="rounded bg-[#28A9E0]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#28A9E0]">
                      {order.customerCode}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#A8A29A]">
                    Placed {formatDate(order.createdAt)} · {order.paymentLabel || order.paymentMethod}
                  </p>
                </div>
                <strong className="text-lg font-bold text-[#C8A24A]">{formatPKR(order.total)}</strong>
              </div>

              <StatusTracker status={order.status} eta={order.eta} adminNote={order.adminNote} />

              <div className="space-y-3 border-t border-white/10 pt-4">
                {(order.items || []).map((item, idx) => (
                  <div key={`${item.productId}-${idx}`} className="rounded-xl border border-white/5 bg-[#1C1C22]/50 p-3">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold text-[#F7F4EE]">
                        {item.name} <span className="text-xs font-normal text-[#A8A29A]">× {item.qty}</span>
                      </span>
                      <span className="font-semibold text-[#C8A24A]">{formatPKR(item.lineTotal ?? item.price * item.qty)}</span>
                    </div>
                    {order.status === "delivered" && (
                      <ReviewForm
                        order={order}
                        item={item}
                        user={user}
                        existingReview={reviewsByKey.get(`${order.id}_${item.productId}`)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
