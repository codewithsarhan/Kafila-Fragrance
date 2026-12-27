import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";
import Loader from "../../components/common/Loader";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../components/common/Toast";
import { getStoreProductById } from "../../services/productService";
import { formatCurrency } from "../../utils/formatCurrency";
import { hasFirebaseConfig } from "../../config/env";

export default function ProductDetails() {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(hasFirebaseConfig);
  const [error, setError] = useState(hasFirebaseConfig ? "" : "Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  const [quantity, setQuantity] = useState(1);
  const { addToCart } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!hasFirebaseConfig) return undefined;
    let active = true;
    getStoreProductById(productId).then((nextProduct) => {
      if (!active) return;
      setProduct(nextProduct);
      setLoading(false);
    }).catch((subscriptionError) => {
      if (!active) return;
      setError(subscriptionError.message);
      setLoading(false);
    });
    return () => { active = false; };
  }, [productId]);

  if (loading) return <main className="page-main"><Loader label="Loading product" /></main>;
  if (error) return <main className="page-main container"><p className="inline-notice" role="alert">{error}</p></main>;
  if (!product) return <main className="page-main container"><div className="empty-collection"><h2>Product not found.</h2><Link className="button button-outline" to="/shop">Return to the collection</Link></div></main>;

  const availableQty = Number(product.availableQty || 0);
  const imageUrl = optimizeCloudinaryUrl(product.imageUrl, 720);

  function handleAdd() {
    const added = addToCart(product, quantity);
    if (added) {
      toast(`${product.name} added to your cart.`);
    } else {
      toast("Stock limit reached.");
    }
  }

  function buyNow() {
    const added = addToCart(product, quantity);
    if (added) navigate("/checkout");
    else toast("Stock limit reached.");
  }

  return (
    <main className="page-main">
      <div className="container breadcrumbs"><Link to="/">Home</Link><span>/</span><Link to="/shop">Collection</Link><span>/</span><span>{product.name}</span></div>
      <section className="container product-detail">
        <div className="product-detail-image">{imageUrl && <img src={imageUrl} alt={product.name} onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}</div>
        <div className="product-detail-copy">
          <p className="eyebrow">{product.brand || product.category || "PRODUCT"}</p>
          <h1>{product.name}</h1>
          <p className="detail-size">{product.sizeMl ? `${product.sizeMl} ml` : product.sku || "Product"}</p>
          <strong className="detail-price">{formatCurrency(product.price, "PKR")}</strong>
          {product.description && <p className="detail-description">{product.description}</p>}
          {product.sku && <p className="detail-description">SKU: {product.sku}</p>}
          <div className="detail-stock">{availableQty > 0 ? <><span className="stock-dot" /> {availableQty} in stock</> : <span className="muted">Out of stock</span>}</div>
          <div className="detail-purchase">
            <div className="quantity-control">
              <button aria-label="Decrease quantity" onClick={() => setQuantity(Math.max(1, quantity - 1))}>−</button>
              <span>{quantity}</span>
              <button aria-label="Increase quantity" onClick={() => setQuantity(Math.min(Math.max(1, availableQty), quantity + 1))}>+</button>
            </div>
            <button className="button button-water button-full" disabled={availableQty <= 0} onClick={handleAdd}>Add to Cart</button>
            <button className="button button-gold button-full" disabled={availableQty <= 0} onClick={buyNow}>Buy Now</button>
          </div>
        </div>
      </section>
    </main>
  );
}
