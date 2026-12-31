import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useStoreSettings } from "../../context/StoreSettingsContext";
import { formatPKR } from "../../lib/format";
import { optimizeCloudinaryUrl } from "../../lib/cloudinary";

export default function CartDrawer({ open, onClose }) {
  const { items, subtotal, updateQuantity, removeFromCart } = useCart();
  const { settings } = useStoreSettings();
  const freeFrom = Number(settings.freeDeliveryMinOrder || 0);
  const deliveryCharge = freeFrom > 0 && subtotal >= freeFrom ? 0 : Number(settings.deliveryCharge || 0);
  const total = subtotal + deliveryCharge;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#141418] text-[#F7F4EE] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8A24A]">Your Bag</p>
            <h2 className="font-serif-luxury text-xl font-semibold">Cart ({items.length})</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#A8A29A] transition hover:text-[#F7F4EE]"
            aria-label="Close cart"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <ShoppingBag className="h-10 w-10 text-[#C8A24A]/50" />
              <p className="font-serif-luxury text-lg text-[#F7F4EE]">Your cart is empty</p>
              <p className="text-sm text-[#A8A29A]">Discover a signature fragrance from our collection.</p>
              <Link to="/shop" onClick={onClose} className="btn-outline-luxury mt-2">
                Explore Shop
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => {
                const imgUrl = item.imageUrl ? optimizeCloudinaryUrl(item.imageUrl, 160) : "";
                return (
                  <li key={item.id} className="flex gap-3 rounded-xl border border-white/10 bg-[#0B0B0D] p-3">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#1C1C22]">
                      {imgUrl ? (
                        <img src={imgUrl} alt={item.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif-luxury text-2xl text-[#C8A24A]/40">K</div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <Link to={`/product/${item.id}`} onClick={onClose} className="truncate text-sm font-semibold text-[#F7F4EE] hover:text-[#DFBC68]">
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="text-[#6B665F] transition hover:text-red-400"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2">
                        <div className="inline-flex items-center rounded-lg border border-white/10 bg-[#141418]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="px-2 py-1 text-[#A8A29A] hover:text-[#F7F4EE]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-7 text-center text-xs font-semibold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="px-2 py-1 text-[#A8A29A] hover:text-[#F7F4EE]"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <strong className="text-sm font-bold text-[#C8A24A]">
                          {formatPKR(item.price * item.quantity)}
                        </strong>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-white/10 bg-[#0B0B0D] px-5 py-4">
            <div className="space-y-1.5 text-sm">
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
            <Link to="/checkout" onClick={onClose} className="btn-gold mt-4 w-full py-3">
              Proceed to Checkout
            </Link>
          </div>
        )}
      </aside>
    </div>
  );
}
