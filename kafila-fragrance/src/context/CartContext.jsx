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
    if (!product?.id || !product.inStock) return;
    const existing = items.find((item) => item.id === product.id);
    commit(existing
      ? items.map((item) => item.id === product.id
        ? { ...item, name: product.name, size: product.size || "", ...getProductPricing(product), taxPercent: product.taxPercent ?? null, imageUrl: product.imageUrl || "", quantity: Math.min(99, item.quantity + quantity) }
        : item)
      : [...items, {
        id: product.id,
        name: product.name,
        size: product.size || "",
        ...getProductPricing(product),
        taxPercent: product.taxPercent ?? null,
        imageUrl: product.imageUrl || "",
        quantity: Math.max(1, Math.min(99, quantity)),
      }]);
  }

  function updateQuantity(id, quantity) {
    if (quantity <= 0) {
      commit(items.filter((item) => item.id !== id));
      return;
    }
    commit(items.map((item) => item.id === id
      ? { ...item, quantity: Math.min(99, quantity) }
      : item));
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