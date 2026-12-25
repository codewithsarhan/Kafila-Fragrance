import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../common/Toast";
import { formatCurrency } from "../../utils/formatCurrency";
import { getProductPricing } from "../../utils/pricing";
import { getProductImageUrl } from "../../utils/productImage";
import { isAdminUser } from "../../config/env";
import { useStoreSettings } from "../../context/StoreSettingsContext";

export default function ProductCard({ product, index = 0 }) {
  const { addToCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useStoreSettings();
  const imageUrl = getProductImageUrl(product);
  const pricing = getProductPricing(product, settings.taxPercent);
  const admin = isAdminUser(user);

  function handleAdd() {
    if (admin) return;
    addToCart(product);
    if (!user) {
      navigate("/auth?next=/checkout&required=order", { state: { from: "/checkout" } });
      return;
    }
    toast("Added to your bag.");
  }

  return (
    <motion.article className={`product-card product-card-${product.scentType === "fresh" ? "cool" : "warm"}`} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5, delay: index * 0.07 }}>
      <Link to={`/product/${product.id}`} className="product-image-wrap">
        {imageUrl && <img src={imageUrl} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}
        {!product.inStock && <span className="stock-tag">Sold out</span>}
        {product.featured && <span className="featured-tag">Featured</span>}
        {pricing.discountAmount > 0 && <span className="discount-tag">{pricing.discountType === "percent" ? `${pricing.discountValue}% OFF` : "ON SALE"}</span>}
      </Link>
      <div className="product-card-body">
        <div className="product-card-meta"><span>{product.category || product.scentType || "Fragrance"}</span><span>{product.size}</span></div>
        <Link to={`/product/${product.id}`} className="product-card-title">{product.name}</Link>
        <small className="price-tax-note">Tax: {pricing.taxPercent}%</small>
        <div className="product-card-bottom">
          <strong>{pricing.discountAmount > 0 ? <><del>{formatCurrency(pricing.price)}</del><span>{formatCurrency(pricing.unitPrice)}</span></> : formatCurrency(pricing.unitPrice)}</strong>
          {!admin && <button type="button" className="quick-add" disabled={!product.inStock} aria-label={`Add ${product.name} to bag`} onClick={handleAdd}>{product.inStock ? "Add +" : "Unavailable"}</button>}
        </div>
      </div>
    </motion.article>
  );
}