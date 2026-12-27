import { createContext, useContext, useState } from "react";
import { getProductPricing } from "../utils/pricing";

const CartContext = createContext(null);

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("kafila-cart") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);

  function commit(nextItems) {
    setItems(nextItems);
    localStorage.setItem("kafila-cart", JSON.stringify(nextItems));
  }

  function addToCart(product, quantity = 1) {
    if (!product?.id) return false;
    const availableQty = Math.max(0, Number(product.availableQty ?? (product.inStock ? 99 : 0)));
    if (availableQty <= 0) return false;
    const existing = items.find((item) => item.id === product.id);
    const currentQty = existing ? existing.quantity : 0;
    const nextQty = Math.min(availableQty, currentQty + Math.max(1, quantity));
    if (nextQty === currentQty) return false;
    const cartItem = {
      id: product.id,
      name: product.name,
      size: product.sizeMl ? `${product.sizeMl} ml` : product.size || "",
      price: Number(product.price || 0),
      unitPrice: Number(product.price || 0),
      imageUrl: product.imageUrl || "",
      availableQty,
      quantity: nextQty,
    };
    commit(existing ? items.map((item) => item.id === product.id ? { ...item, ...cartItem } : item) : [...items, cartItem]);
    return true;
  }

  function updateQuantity(id, quantity) {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    const availableQty = Math.max(1, Number(item.availableQty || 99));
    if (quantity <= 0) {
      commit(items.filter((entry) => entry.id !== id));
      return;
    }
    commit(items.map((entry) => entry.id === id ? { ...entry, quantity: Math.min(availableQty, quantity) } : entry));
  }

  function removeFromCart(id) {
    commit(items.filter((item) => item.id !== id));
  }

  function clearCart() {
    commit([]);
  }

  const value = {
    items,
    count: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: items.reduce((total, item) => total + (Number(item.unitPrice ?? item.price) || 0) * item.quantity, 0),
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider.");
  return value;
}