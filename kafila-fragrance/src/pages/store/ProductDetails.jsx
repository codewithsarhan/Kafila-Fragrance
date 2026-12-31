import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from "lucide-react";
import Loader from "../../components/common/Loader";
import { subscribeProductReviews, subscribeProducts } from "../../lib/storefrontData";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";
import { formatDate, formatPKR } from "../../lib/format";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { useToast } from "../../components/common/Toast";

export default function ProductDetails() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { settings } = useStoreSettings();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    const stopProducts = subscribeProducts((items) => {
      setProducts(items);
      setLoading(false);
    }, () => setLoading(false));
    const stopReviews = subscribeProductReviews(productId, setReviews, () => {});
    return () => {
      stopProducts();
      stopReviews();
    };
  }, [productId]);

  const product = products.find((item) => item.id === productId && !item.archived);
  const avgRating = useMemo(() => {
    if (!reviews.length) return 0;
    return reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length;
  }, [reviews]);

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-12"><Loader label="Loading fragrance…" /></div>;

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif-luxury text-3xl text-[#F7F4EE]">Fragrance not found</h1>
        <p className="mt-2 text-sm text-[#A8A29A]">This product may have been archived or removed.</p>
        <Link to="/shop" className="btn-gold mt-6">Back to Shop</Link>
      </div>
    );
  }

  const stockQty = Math.max(0, Number(product.stockQty || 0));
  const inStock = stockQty > 0;
  const imgUrl = product.imageUrl ? optimizeCloudinaryUrl(product.imageUrl, 800) : "";

  function handleAddToCart() {
    if (!inStock) return;
    if (addToCart(product, quantity)) {
      toast(`${product.name} added to cart.`);
    }
  }

  function handleOrderNow() {
    if (!inStock) return;
    addToCart(product, quantity);
    if (!user) {
      navigate("/auth?next=/checkout&reason=order");
      return;
    }
    navigate("/checkout");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/shop" className="mb-6 inline-flex items-center gap-1.5 text-sm text-[#A8A29A] transition hover:text-[#DFBC68]">
        <ArrowLeft className="h-4 w-4" /> Back to Shop
      </Link>

      <div className="grid gap-10 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#141418]">
          <div className="aspect-square w-full bg-[#0B0B0D]">
            {imgUrl ? (
              <img src={imgUrl} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-serif-luxury text-7xl text-[#C8A24A]/35">
                K
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col justify-center">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                inStock
                  ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30"
                  : "bg-red-500/15 text-red-300 ring-1 ring-red-400/30"
              }`}
            >
              {inStock ? `In stock (${stockQty} available)` : "Out of stock"}
            </span>
            <span className="inline-flex items-center gap-1 text-sm text-[#A8A29A]">
              <Star className={`h-4 w-4 ${reviews.length ? "fill-[#C8A24A] text-[#C8A24A]" : "text-[#6B665F]"}`} />
              {reviews.length ? `${avgRating.toFixed(1)} · ${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}` : "No reviews yet"}
            </span>
          </div>

          <h1 className="mt-4 font-serif-luxury text-4xl font-semibold text-[#F7F4EE] sm:text-5xl">
            {product.name}
          </h1>

          <p className="mt-4 text-3xl font-bold text-[#C8A24A]">{formatPKR(product.price)}</p>

          <div className="mt-6 whitespace-pre-line rounded-xl border border-white/10 bg-[#141418] p-5 text-sm leading-relaxed text-[#D6D2C9]">
            {product.description || "A crafted signature perfume from Kafila Fragrance."}
          </div>

          {inStock && (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium text-[#A8A29A]">Quantity</span>
                <div className="inline-flex items-center rounded-lg border border-white/15 bg-[#141418]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2 text-[#F7F4EE] hover:text-[#C8A24A]"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="min-w-10 text-center text-sm font-bold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(stockQty, q + 1))}
                    className="px-3 py-2 text-[#F7F4EE] hover:text-[#C8A24A]"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={handleOrderNow} className="btn-gold flex-1 py-3">
                  Order Now — {formatPKR(Number(product.price || 0) * quantity)}
                </button>
                <button type="button" onClick={handleAddToCart} className="btn-outline-luxury flex-1 py-3">
                  <ShoppingBag className="h-4 w-4" /> Add to Cart
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-5 text-xs text-[#A8A29A]">
            <span className="inline-flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#C8A24A]" /> Est. delivery: {settings.defaultEta || "2–4 working days"}
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#28A9E0]" /> Verified buyer reviews only
            </span>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="mt-16 border-t border-white/10 pt-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A24A]">Verified Feedback</p>
            <h2 className="mt-1 font-serif-luxury text-2xl font-semibold text-[#F7F4EE]">
              Customer Reviews ({reviews.length})
            </h2>
          </div>
          <Link to="/orders" className="text-xs font-semibold text-[#DFBC68] hover:underline">
            Delivered order? Leave a review →
          </Link>
        </div>

        {reviews.length === 0 ? (
          <div className="gold-card p-8 text-center text-sm text-[#A8A29A]">
            No reviews yet. Customers with a delivered order containing this fragrance can leave a verified rating from My Orders.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article key={review.id} className="gold-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#F7F4EE]">{review.customerName || "Verified Buyer"}</p>
                    <p className="text-[11px] text-[#28A9E0]">Verified Purchase</p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }, (_, idx) => (
                      <Star
                        key={idx}
                        className={`h-4 w-4 ${idx < Number(review.rating) ? "fill-[#C8A24A] text-[#C8A24A]" : "text-white/15"}`}
                      />
                    ))}
                  </div>
                </div>
                {review.comment && <p className="mt-3 text-sm leading-relaxed text-[#D6D2C9]">{review.comment}</p>}
                <p className="mt-3 text-[11px] text-[#6B665F]">{formatDate(review.createdAt)}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
