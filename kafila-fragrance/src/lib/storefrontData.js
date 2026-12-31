import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { normalizeStoreSettings } from "../config/brand";
import { formatCustomerCode, generateOrderCode } from "./format";

function requireDb() {
  if (!db) throw new Error("Firebase is not configured. Check your VITE_FIREBASE_* environment variables.");
  return db;
}

function toMillis(value) {
  if (!value) return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

// ---------------------------------------------------------------------------
// Settings (settings/store)
// ---------------------------------------------------------------------------
export function subscribeSettings(callback, onError) {
  return onSnapshot(
    doc(requireDb(), "settings", "store"),
    (snapshot) => callback(normalizeStoreSettings(snapshot.exists() ? snapshot.data() : {})),
    (error) => {
      if (onError) onError(error);
    },
  );
}

export async function saveSettings(settings) {
  const normalized = normalizeStoreSettings(settings);
  await setDoc(
    doc(requireDb(), "settings", "store"),
    {
      ...normalized,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// ---------------------------------------------------------------------------
// Products (products/{productId})
// ---------------------------------------------------------------------------
export function subscribeProducts(callback, onError) {
  return onSnapshot(
    collection(requireDb(), "products"),
    (snapshot) => {
      const items = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
    },
  );
}

export async function saveProduct(product, id = "") {
  const database = requireDb();
  const price = Math.max(0, Number(product.price) || 0);
  const stockQty = Math.max(0, Math.floor(Number(product.stockQty) || 0));
  const payload = {
    name: String(product.name || "").trim(),
    price,
    stockQty,
    description: String(product.description || "").trim(),
    imageUrl: String(product.imageUrl || "").trim(),
    imagePublicId: String(product.imagePublicId || "").trim(),
    archived: Boolean(product.archived),
    updatedAt: serverTimestamp(),
  };
  if (!payload.name) throw new Error("Product name is required.");
  if (id) {
    await updateDoc(doc(database, "products", id), payload);
    return id;
  }
  const ref = await addDoc(collection(database, "products"), {
    ...payload,
    archived: false,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function setProductArchived(id, archived) {
  await updateDoc(doc(requireDb(), "products", id), {
    archived: Boolean(archived),
    updatedAt: serverTimestamp(),
  });
}

// ---------------------------------------------------------------------------
// Customer Profiles (users/{uid})
// ---------------------------------------------------------------------------
export async function getUserProfile(uid) {
  if (!uid) return null;
  const snapshot = await getDoc(doc(requireDb(), "users", uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  return {
    ...data,
    customerCode: data.customerCode || formatCustomerCode(uid),
  };
}

export async function ensureUserProfile(user, extra = {}) {
  if (!user?.uid) return null;
  const database = requireDb();
  const ref = doc(database, "users", user.uid);
  const customerCode = formatCustomerCode(user.uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    const profile = {
      uid: user.uid,
      customerCode,
      name: String(extra.name || user.displayName || "").trim(),
      email: String(user.email || extra.email || "").trim().toLowerCase(),
      phone: String(extra.phone || "").trim(),
      city: String(extra.city || "").trim(),
      address: String(extra.address || "").trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  }
  const existing = snapshot.data();
  const updates = {};
  if (!existing.customerCode) updates.customerCode = customerCode;
  if (extra.name !== undefined && extra.name.trim()) updates.name = extra.name.trim();
  if (extra.phone !== undefined) updates.phone = String(extra.phone || "").trim();
  if (extra.city !== undefined) updates.city = String(extra.city || "").trim();
  if (extra.address !== undefined) updates.address = String(extra.address || "").trim();
  if (Object.keys(updates).length > 0) {
    updates.updatedAt = serverTimestamp();
    await updateDoc(ref, updates);
  }
  return { ...existing, ...updates, customerCode: existing.customerCode || customerCode };
}

// ---------------------------------------------------------------------------
// Orders (orders/{orderId})
// Status pipeline: pending -> packing -> out_for_delivery -> delivered | rejected
// ---------------------------------------------------------------------------
export async function placeOrder({ user, customer, items, paymentMethod, paymentLabel, senderName, transactionId, deliveryCharge = 0 }) {
  if (!user?.uid) throw new Error("Please sign in to place your order.");
  if (!Array.isArray(items) || items.length === 0) throw new Error("Your cart is empty.");

  const database = requireDb();
  const customerCode = formatCustomerCode(user.uid);
  const orderCode = generateOrderCode();
  const cleanItems = items.map((item) => {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const price = Math.max(0, Number(item.price) || 0);
    return {
      productId: String(item.id || item.productId),
      name: String(item.name || "Fragrance"),
      price,
      qty,
      lineTotal: Math.round(price * qty),
      imageUrl: String(item.imageUrl || ""),
    };
  });
  const subtotal = cleanItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const safeDelivery = Math.max(0, Number(deliveryCharge) || 0);
  const total = subtotal + safeDelivery;

  const orderPayload = {
    orderCode,
    customerUid: user.uid,
    customerCode,
    customerEmail: String(user.email || "").trim().toLowerCase(),
    customerName: String(customer.name || "").trim(),
    phone: String(customer.phone || "").trim(),
    city: String(customer.city || "").trim(),
    address: String(customer.address || "").trim(),
    note: String(customer.note || "").trim(),
    paymentMethod: String(paymentMethod || "cod"),
    paymentLabel: String(paymentLabel || "Cash on Delivery (COD)"),
    senderName: String(senderName || "").trim(),
    transactionId: String(transactionId || "").trim(),
    items: cleanItems,
    subtotal,
    deliveryCharge: safeDelivery,
    total,
    status: "pending",
    eta: "",
    adminNote: "",
    stockDeducted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(database, "orders"), orderPayload);
  // Save customer's latest delivery details best-effort
  try {
    await ensureUserProfile(user, {
      name: orderPayload.customerName,
      phone: orderPayload.phone,
      city: orderPayload.city,
      address: orderPayload.address,
    });
  } catch {
    // Non-blocking profile save
  }
  return { id: ref.id, ...orderPayload };
}

export function subscribeCustomerOrders(uid, callback, onError) {
  if (!uid) {
    callback([]);
    return () => {};
  }
  const q = query(collection(requireDb(), "orders"), where("customerUid", "==", uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
    },
  );
}

export function subscribeAllOrders(callback, onError) {
  return onSnapshot(
    collection(requireDb(), "orders"),
    (snapshot) => {
      const items = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
    },
  );
}

export async function approveAndPackOrder(orderId, eta, adminNote = "") {
  const database = requireDb();
  const orderRef = doc(database, "orders", orderId);

  await runTransaction(database, async (transaction) => {
    const orderSnap = await transaction.get(orderRef);
    if (!orderSnap.exists()) throw new Error("Order not found.");
    const order = orderSnap.data();
    if (order.status !== "pending") throw new Error("Only pending orders can be approved.");

    const items = Array.isArray(order.items) ? order.items : [];
    const productRefs = items.map((item) => doc(database, "products", item.productId));
    const productSnaps = [];
    for (const ref of productRefs) {
      productSnaps.push(await transaction.get(ref));
    }

    if (!order.stockDeducted) {
      for (let i = 0; i < items.length; i += 1) {
        const snap = productSnaps[i];
        if (!snap.exists()) throw new Error(`Product "${items[i].name}" no longer exists.`);
        const currentStock = Math.max(0, Number(snap.data().stockQty || 0));
        const qty = Math.max(1, Number(items[i].qty || 1));
        if (currentStock < qty) {
          throw new Error(`Not enough stock for "${items[i].name}" (${currentStock} left, ${qty} needed).`);
        }
      }
      for (let i = 0; i < items.length; i += 1) {
        const currentStock = Math.max(0, Number(productSnaps[i].data().stockQty || 0));
        const qty = Math.max(1, Number(items[i].qty || 1));
        transaction.update(productRefs[i], {
          stockQty: currentStock - qty,
          updatedAt: serverTimestamp(),
        });
      }
    }

    transaction.update(orderRef, {
      status: "packing",
      eta: String(eta || "").trim() || "2–3 days",
      adminNote: String(adminNote || "").trim(),
      stockDeducted: true,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function rejectOrder(orderId, adminNote = "") {
  const database = requireDb();
  const orderRef = doc(database, "orders", orderId);

  await runTransaction(database, async (transaction) => {
    const orderSnap = await transaction.get(orderRef);
    if (!orderSnap.exists()) throw new Error("Order not found.");
    const order = orderSnap.data();

    if (order.stockDeducted) {
      const items = Array.isArray(order.items) ? order.items : [];
      const productRefs = items.map((item) => doc(database, "products", item.productId));
      const productSnaps = [];
      for (const ref of productRefs) {
        productSnaps.push(await transaction.get(ref));
      }
      for (let i = 0; i < items.length; i += 1) {
        if (productSnaps[i].exists()) {
          const currentStock = Math.max(0, Number(productSnaps[i].data().stockQty || 0));
          const qty = Math.max(1, Number(items[i].qty || 1));
          transaction.update(productRefs[i], {
            stockQty: currentStock + qty,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    transaction.update(orderRef, {
      status: "rejected",
      adminNote: String(adminNote || "").trim(),
      stockDeducted: false,
      updatedAt: serverTimestamp(),
    });
  });
}

export async function updateOrderStatus(orderId, nextStatus, extra = {}) {
  const allowed = ["packing", "out_for_delivery", "delivered"];
  if (!allowed.includes(nextStatus)) throw new Error("Invalid order status.");
  await updateDoc(doc(requireDb(), "orders", orderId), {
    status: nextStatus,
    ...(extra.eta !== undefined ? { eta: String(extra.eta || "").trim() } : {}),
    ...(extra.adminNote !== undefined ? { adminNote: String(extra.adminNote || "").trim() } : {}),
    updatedAt: serverTimestamp(),
  });
}

// ---------------------------------------------------------------------------
// Reviews (reviews/{orderId}_{productId})
// ---------------------------------------------------------------------------
export function subscribeAllReviews(callback, onError) {
  return onSnapshot(
    collection(requireDb(), "reviews"),
    (snapshot) => {
      const items = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
    },
  );
}

export function subscribeProductReviews(productId, callback, onError) {
  if (!productId) {
    callback([]);
    return () => {};
  }
  const q = query(collection(requireDb(), "reviews"), where("productId", "==", productId));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((entry) => ({ id: entry.id, ...entry.data() }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      callback(items);
    },
    (error) => {
      if (onError) onError(error);
    },
  );
}

export async function submitVerifiedReview({ orderId, orderCode, productId, productName, user, rating, comment }) {
  if (!user?.uid) throw new Error("Sign in to submit a review.");
  const numericRating = Math.round(Number(rating));
  if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new Error("Choose a star rating from 1 to 5.");
  }
  const reviewId = `${orderId}_${productId}`;
  const reviewRef = doc(requireDb(), "reviews", reviewId);
  const existing = await getDoc(reviewRef);
  if (existing.exists()) {
    throw new Error("You have already reviewed this product for this order.");
  }
  await setDoc(reviewRef, {
    orderId,
    orderCode: String(orderCode || ""),
    productId,
    productName: String(productName || ""),
    customerUid: user.uid,
    customerCode: formatCustomerCode(user.uid),
    customerName: String(user.displayName || user.email?.split("@")[0] || "Verified Buyer"),
    rating: numericRating,
    comment: String(comment || "").trim(),
    createdAt: serverTimestamp(),
  });
}

export async function deleteReview(reviewId) {
  await deleteDoc(doc(requireDb(), "reviews", reviewId));
}

export function computeProductRatings(reviews = []) {
  const map = new Map();
  reviews.forEach((review) => {
    const pid = review.productId;
    if (!pid) return;
    const entry = map.get(pid) || { sum: 0, count: 0 };
    entry.sum += Number(review.rating) || 0;
    entry.count += 1;
    map.set(pid, entry);
  });
  const result = new Map();
  map.forEach((entry, pid) => {
    result.set(pid, {
      avg: entry.count ? entry.sum / entry.count : 0,
      count: entry.count,
    });
  });
  return result;
}
