import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useCart } from "../../context/CartContext";
import { useToast } from "../common/Toast";
import { formatCurrency } from "../../utils/formatCurrency";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";

export default function ProductCard({ product, index = 0 }) {
  const { addToCart, getItem } = useCart();
  const toast = useToast();
  const imageUrl = optimizeCloudinaryUrl(product.imageUrl, 480);
  const availableQty = Number(product.availableQty || 0);
  const stockLabel = availableQty <= 0 ? "Out of Stock" : availableQty <= 5 ? "Low Stock" : "In Stock";

  function handleAdd() {
    const added = addToCart(product, 1);
    if (added) toast("Added to your cart.");
    else toast("Stock limit reached.");
  }

  return (
    <motion.article className="product-card" initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.5, delay: index * 0.07 }}>
      <Link to={`/product/${product.id}`} className="product-image-wrap">
        {imageUrl && <img src={imageUrl} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}
        <span className={`stock-tag ${availableQty <= 0 ? "out" : availableQty <= 5 ? "low" : "in"}`}>{stockLabel}</span>
      </Link>
      <div className="product-card-body">
        <div className="product-card-meta"><span>{product.brand || product.category || "Product"}</span><span>{product.sizeMl ? `${product.sizeMl} ml` : product.sku}</span></div>
        <Link to={`/product/${product.id}`} className="product-card-title">{product.name}</Link>
        <div className="product-card-bottom">
          <strong>{formatCurrency(product.price, "PKR")}</strong>
          <button type="button" className="quick-add" disabled={availableQty <= 0} aria-label={`Add ${product.name} to cart`} onClick={handleAdd}>{availableQty > 0 ? "Add to Cart" : "Out of Stock"}</button>
        </div>
      </div>
    </motion.article>
  );
}
