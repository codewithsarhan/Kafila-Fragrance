import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import ProductFormModal from "../../components/admin/ProductFormModal";
import Loader from "../../components/common/Loader";
import { deleteProduct, saveProduct, subscribeProducts } from "../../services/productService";
import { formatCurrency } from "../../utils/formatCurrency";
import { getCloudinaryProductImageUrl } from "../../utils/productImage";

export default function ManageProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalProduct, setModalProduct] = useState(undefined);
  const [savingId, setSavingId] = useState("");

  useEffect(() => subscribeProducts((data) => { setProducts(data); setLoading(false); }, (subscriptionError) => { setError(subscriptionError.message); setLoading(false); }), []);

  async function toggle(product, field) {
    setSavingId(product.id);
    setError("");
    const currentValue = field === "active" ? product.active !== false : Boolean(product[field]);
    try {
      await saveProduct({ ...product, [field]: !currentValue }, product.id);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setSavingId("");
    }
  }

  async function remove(product) {
    if (!window.confirm(`Delete ${product.name}? This cannot be undone.`)) return;
    setError("");
    try {
      await deleteProduct(product.id);
    } catch (actionError) {
      setError(actionError.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page-heading"><div><p className="eyebrow">YOUR CATALOGUE</p><h1>Products <span>{products.length}</span></h1><p>Curate the fragrances your customers discover.</p></div><button className="button button-gold" onClick={() => setModalProduct(null)}>＋ Add product</button></div>
      {error && <p className="inline-notice error-notice" role="alert">{error}</p>}
      <div className="admin-table-card">
        {loading ? <Loader label="Loading products" /> : products.length === 0 ? <div className="admin-empty"><span>✦</span><h2>Your collection starts here.</h2><p>Add a fragrance to make it visible in your store.</p><button className="button button-gold" onClick={() => setModalProduct(null)}>Add your first product</button></div> :
          <div className="table-scroll"><table className="admin-table"><thead><tr><th>FRAGRANCE</th><th>ORIGINAL / DISCOUNT</th><th>VISIBILITY</th><th>STOCK</th><th>ACTIONS</th></tr></thead><tbody>
            {products.map((product) => <tr key={product.id}><td><div className="table-product"><div className="table-thumb">{getCloudinaryProductImageUrl(product.imageUrl) && <img src={getCloudinaryProductImageUrl(product.imageUrl)} alt="" />}</div><span><strong>{product.name}</strong><small>{product.size} · {product.category || product.scentType}</small></span></div></td><td><strong>{formatCurrency(product.price)}</strong><small>{product.discountType && product.discountType !== "none" ? `${product.discountType === "percent" ? `${product.discountValue}%` : formatCurrency(product.discountValue)} discount` : "No discount"} · Tax {product.taxPercent ?? "store default"}%</small></td><td><button className={`status-toggle ${product.active !== false ? "is-live" : ""}`} disabled={savingId === product.id} onClick={() => toggle(product, "active")}>{product.active !== false ? "Visible" : "Hidden"}</button></td><td><button className={`status-toggle ${product.inStock ? "is-live" : ""}`} disabled={savingId === product.id} onClick={() => toggle(product, "inStock")}>{product.inStock ? "In stock" : "Out of stock"}</button></td><td><div className="row-actions"><button onClick={() => setModalProduct(product)}>Edit</button><button className="danger-text" onClick={() => remove(product)}>Delete</button></div></td></tr>)}
          </tbody></table></div>}
      </div>
      <AnimatePresence>{modalProduct !== undefined && <ProductFormModal key="product-form" product={modalProduct || undefined} onClose={() => setModalProduct(undefined)} onSaved={() => setModalProduct(undefined)} />}</AnimatePresence>
    </div>
  );
}