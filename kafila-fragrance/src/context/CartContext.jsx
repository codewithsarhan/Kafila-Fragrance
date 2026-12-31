import { createContext, useContext, useState } from "react";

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
    const stockQty = Math.max(0, Number(product.stockQty ?? 0));
    if (stockQty <= 0) return false;
    const existing = items.find((item) => item.id === product.id);
    const currentQty = existing ? Number(existing.quantity) || 0 : 0;
    const nextQty = Math.min(stockQty, currentQty + Math.max(1, Math.floor(Number(quantity) || 1)));
    const entry = {
      id: product.id,
      name: product.name,
      price: Math.max(0, Number(product.price) || 0),
      imageUrl: product.imageUrl || "",
      stockQty,
      quantity: nextQty,
    };
    commit(
      existing
        ? items.map((item) => (item.id === product.id ? entry : item))
        : [...items, entry],
    );
    return true;
  }

  function updateQuantity(id, quantity) {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    if (quantity <= 0) {
      commit(items.filter((item) => item.id !== id));
      return;
    }
    const maxQty = Math.max(1, Number(target.stockQty || 99));
    commit(items.map((item) => (item.id === id ? { ...item, quantity: Math.min(maxQty, quantity) } : item)));
  }

  function removeFromCart(id) {
    commit(items.filter((item) => item.id !== id));
  }

  function clearCart() {
    commit([]);
  }

  const count = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const subtotal = items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0);

  return (
    <CartContext.Provider value={{ items, count, subtotal, addToCart, updateQuantity, removeFromCart, clearCart }}>
      {children}
    </CartContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider.");
  return value;
}
