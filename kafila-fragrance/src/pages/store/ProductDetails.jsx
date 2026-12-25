import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Loader from "../../components/common/Loader";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../components/common/Toast";
import { subscribeProducts } from "../../services/productService";
import { formatCurrency } from "../../utils/formatCurrency";
import { hasFirebaseConfig } from "../../config/env";
import { useAuth } from "../../context/AuthContext";
import { isAdminUser } from "../../config/env";
import { getProductPricing } from "../../utils/pricing";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { getProductImageUrl } from "../../utils/productImage";

export default function ProductDetails() {
  const { productId } = useParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();
  const toast = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { settings } = useStoreSettings();

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    return subscribeProducts(
      (nextProducts) => { setProducts(nextProducts); setLoading(false); },
      (subscriptionError) => { setError(subscriptionError.message); setLoading(false); },
    );
  }, []);

  const product = products.find((entry) => entry.id === productId && entry.active !== false);
  if (loading) return <main className="page-main"><Loader label="Loading fragrance" /></main>;
  if (error) return <main className="page-main container"><p className="inline-notice" role="alert">{error}</p></main>;
  if (!product) return <main className="page-main container"><div className="empty-collection"><h2>Fragrance not found.</h2><Link className="button button-outline" to="/shop">Return to the collection</Link></div></main>;
  const pricing = getProductPricing(product, settings.taxPercent);
  const imageUrl = getProductImageUrl(product);
  const isAdmin = isAdminUser(user);

  function addProduct() {
    if (isAdmin) return;
    addToCart(product, quantity);
    if (!user) {
      navigate("/auth?next=/checkout&required=order", { state: { from: "/checkout" } });
      return;
    }
    toast(`${product.name} added to your bag.`);
  }

  return (
    <main className="page-main">
      <div className="container breadcrumbs"><Link to="/">Home</Link><span>/</span><Link to="/shop">Collection</Link><span>/</span><span>{product.name}</span></div>
      <section className="container product-detail">
        <div className="product-detail-image">{imageUrl && <img src={imageUrl} alt={product.name} onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}</div>
        <div className="product-detail-copy"><p className="eyebrow">{product.category || product.scentType || "THE KAFILA COLLECTION"}</p><h1>{product.name}</h1><p className="detail-size">{product.size || "A signature scent"}</p><strong className="detail-price">{pricing.discountAmount > 0 ? <><del>{formatCurrency(pricing.price)}</del> {formatCurrency(pricing.unitPrice)} <span className="discount-tag">{pricing.discountType === "percent" ? `${pricing.discountValue}% OFF` : "SALE"}</span></> : formatCurrency(pricing.unitPrice)}</strong><small className="price-tax-note">Tax: {pricing.taxPercent}% · calculated at checkout</small>
          {product.description && <p className="detail-description">{product.description}</p>}
          {product.notes && <div className="notes-block"><span className="eyebrow">SCENT NOTES</span><p>{product.notes}</p></div>}
          <div className="detail-stock">{product.inStock ? <><span className="stock-dot" /> In stock, ready to make an impression</> : <span className="muted">Currently unavailable</span>}</div>
          {!isAdmin && <div className="detail-purchase"><div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button><span>{quantity}</span><button aria-label="Increase quantity" onClick={() => setQuantity(Math.min(99, quantity + 1))}>+</button></div><button className="button button-water button-full" disabled={!product.inStock} onClick={addProduct}>Add to bag — {formatCurrency(pricing.unitPrice * quantity)}</button></div>}
          <div className="product-reassurance"><span>✧ Secure checkout</span><span>✧ Carefully packed</span></div>
        </div>
      </section>
    </main>
  );
}