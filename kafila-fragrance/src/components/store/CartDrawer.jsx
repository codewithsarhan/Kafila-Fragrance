import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, Trash2, X } from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { formatCurrency } from "../../utils/formatCurrency";
import { getCartTotals } from "../../utils/pricing";
import { getProductImageUrl } from "../../utils/productImage";

export default function CartDrawer({ open, onClose }) {
  const { items, updateQuantity, removeFromCart } = useCart();
  const { settings, loading: settingsLoading, error: settingsError } = useStoreSettings();
  const liveTotals = getCartTotals(items, 0, settings.taxPercent);
  const deliveryCharge = settings.freeDeliveryMinOrder > 0 && liveTotals.subtotal >= settings.freeDeliveryMinOrder
    ? 0
    : Number(settings.deliveryCharge) || 0;
  const totals = getCartTotals(items, deliveryCharge, settings.taxPercent);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="drawer-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
          <motion.aside
            className="cart-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.32, ease: [0.2, 0.7, 0.25, 1] }}
          >
            <div className="drawer-heading">
              <div><p className="eyebrow">YOUR SELECTION</p><h2 id="cart-title">Shopping bag <span>({items.length})</span></h2></div>
              <button className="close-button" onClick={onClose} aria-label="Close shopping bag"><X size={18} /></button>
            </div>
            <div className="cart-lines">
              {!items.length && <div className="empty-state"><h3>Your bag is waiting</h3><p>Discover a fragrance that feels like you.</p><Link className="button button-outline" to="/shop" onClick={onClose}>Explore fragrances</Link></div>}
              {totals.lines.map((item) => (
                <div className="cart-line" key={item.id}>
                  <div className="cart-thumb">{getProductImageUrl(item) && <img src={getProductImageUrl(item)} alt="" onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />}</div>
                  <div className="cart-line-info">
                    <strong>{item.name}</strong><small>{item.size}</small>
                    <div className="quantity-control">
                      <button aria-label={`Remove one ${item.name}`} onClick={() => updateQuantity(item.id, item.quantity - 1)}><Minus size={12} /></button>
                      <span>{item.quantity}</span>
                      <button aria-label={`Add one ${item.name}`} onClick={() => updateQuantity(item.id, item.quantity + 1)}><Plus size={12} /></button>
                    </div>
                  </div>
                  <div className="cart-line-price">                                    <strong>{item.discountAmount > 0 && <del>{formatCurrency(item.price * item.quantity)}</del>}{formatCurrency(item.unitPrice * item.quantity)}<small className="price-tax-note">Tax {item.taxPercent}% · Save {formatCurrency(item.discountAmount * item.quantity)}</small></strong><button className="text-button" onClick={() => removeFromCart(item.id)}><Trash2 size={12} /> Remove</button></div>
                </div>
              ))}
            </div>
            {items.length > 0 && (
              <div className="cart-summary">
                <div><span>Subtotal after discounts</span><strong>{formatCurrency(totals.subtotal)}</strong></div>
                <div><span>Delivery</span><strong>{settingsLoading ? "Calculating..." : deliveryCharge === 0 ? "Complimentary" : formatCurrency(deliveryCharge)}</strong></div>
                <div><span>Product taxes</span><strong>{settingsLoading ? "Calculating..." : formatCurrency(totals.taxAmount)}</strong></div>
                {settings.freeDeliveryMinOrder > 0 && totals.subtotal < settings.freeDeliveryMinOrder && <p className="shipping-hint">Free delivery on orders over {formatCurrency(settings.freeDeliveryMinOrder)}.</p>}
                <div className="summary-total"><span>Total</span><strong>{settingsLoading ? "Calculating..." : formatCurrency(totals.total)}</strong></div>
                {settingsError && <p className="inline-notice error-notice" role="alert">Checkout totals are unavailable: {settingsError}</p>}
                <Link
                  className={`button button-gold button-full shimmer-button ${settingsLoading || settingsError ? "is-disabled" : ""}`}
                  aria-disabled={settingsLoading || Boolean(settingsError)}
                  to="/checkout"
                  onClick={(event) => { if (settingsLoading || settingsError) event.preventDefault(); else onClose(); }}
                >
                  Continue to checkout <span>→</span>
                </Link>
                <small className="secure-note">Thoughtfully packed, delivered with care.</small>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
