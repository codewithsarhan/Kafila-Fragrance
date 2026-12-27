import { collection, doc, getDoc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { defaultStoreId } from "../config/env";

const STORE_ID = defaultStoreId || "TSMV87WlLchooVkZlR9N";

function ordersCollection() {
  return collection(db, "stores", STORE_ID, "orders");
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function random6() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

export async function createOrder(orderPayload, user) {
  if (!user?.uid) throw new Error("Sign in before placing an order.");
  const items = Array.isArray(orderPayload?.items) ? orderPayload.items : [];
  if (!items.length) throw new Error("Your cart is empty.");
  for (const item of items) {
    if (!item?.productId) throw new Error("Invalid cart item.");
    if (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0) throw new Error("Quantities must be positive whole numbers.");
  }
  const buyerName = String(orderPayload.buyerName || "").trim();
  const buyerPhone = String(orderPayload.buyerPhone || "").trim();
  const city = String(orderPayload.city || "").trim();
  const address = String(orderPayload.address || "").trim();
  if (!buyerName || !buyerPhone || !city || !address) throw new Error("Complete all delivery details.");

  const idempotencyKey = crypto.randomUUID();
  const receiptNo = `KF-${Date.now().toString(36).toUpperCase()}-${random6()}`;

  return runTransaction(db, async (transaction) => {
    const productRefs = items.map((item) => doc(db, "stores", STORE_ID, "products", item.productId));
    const productSnaps = await Promise.all(productRefs.map((ref) => transaction.get(ref)));
    const builtItems = items.map((item, index) => {
      const snap = productSnaps[index];
      if (!snap.exists()) throw new Error("A selected product is no longer available.");
      const product = snap.data();
      if (product.archived === true || product.status === "archived" || product.status === "inactive") throw new Error("A selected product is no longer available.");
      const unitPrice = Number(product.unitPrice || 0);
      const availableStock = Number(product.stockQty || 0) - Number(product.reservedQty || 0);
      const qty = Number(item.qty);
      if (availableStock < qty) throw new Error(`Not enough stock for ${product.name || "a selected product"}.`);
      transaction.update(productRefs[index], { reservedQty: Number(product.reservedQty || 0) + qty, updatedAt: serverTimestamp() });
      return {
        productId: item.productId,
        name: product.name,
        sku: product.sku || "",
        sizeMl: Number(product.sizeMl || 0),
        unitPrice,
        purchaseCost: Number(product.purchasePrice || 0),
        qty,
        lineTotal: unitPrice * qty,
      };
    });
    const totalAmount = builtItems.reduce((total, item) => total + item.lineTotal, 0);
    const orderRef = doc(db, "stores", STORE_ID, "orders", idempotencyKey);
    transaction.set(orderRef, {
      receiptNo,
      idempotencyKey,
      source: "storefront",
      customerUid: user.uid,
      customerEmail: user.email || "",
      buyerName,
      buyerPhone,
      city,
      address,
      buyerNote: String(orderPayload.buyerNote || "").trim(),
      customerId: null,
      customerCode: "",
      orderType: "stock",
      orderPurpose: "Online storefront order",
      paymentMethod: orderPayload.paymentMethod || "Cash on Delivery",
      onlineProvider: orderPayload.onlineProvider || "",
      transactionId: orderPayload.transactionId || "",
      paymentProofUrl: orderPayload.paymentProofUrl || "",
      paymentStatus: "Unpaid",
      paidAmount: 0,
      remainingBalance: totalAmount,
      status: "pending",
      locked: false,
      resolvedAt: null,
      items: builtItems,
      totalAmount,
      createdAt: serverTimestamp(),
      createdBy: { uid: user.uid, name: buyerName },
    });
    return { orderId: idempotencyKey, receiptNo, totalAmount };
  });
}

export function subscribeCustomerOrders(customerUid, onData, onError = console.error) {
  const q = query(ordersCollection(), where("customerUid", "==", customerUid));
  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })).sort((a, b) => {
      const aTime = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
      const bTime = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
      return bTime - aTime;
    });
    onData(orders);
  }, onError);
}

export async function getTracking(receiptNo, phone) {
  const normalizedReceipt = String(receiptNo || "").trim().toUpperCase();
  const normalizedPhone = normalizePhone(phone);
  const q = query(ordersCollection(), where("receiptNo", "==", normalizedReceipt));
  const snapshot = await getDocs(q);
  const docSnap = snapshot.docs[0];
  if (!docSnap) throw new Error("Order not found.");
  const order = { id: docSnap.id, ...docSnap.data() };
  if (normalizePhone(order.buyerPhone) !== normalizedPhone) throw new Error("Phone number does not match this order.");
  return order;
}

export function subscribeOrderByReceipt(receiptNo, onData, onError = console.error) {
  const normalizedReceipt = String(receiptNo || "").trim().toUpperCase();
  const q = query(ordersCollection(), where("receiptNo", "==", normalizedReceipt));
  return onSnapshot(q, (snapshot) => {
    const docSnap = snapshot.docs[0];
    if (!docSnap) return onData(null);
    onData({ id: docSnap.id, ...docSnap.data() });
  }, onError);
}

export function subscribeOrders(callback, onError = console.error) {
  return onSnapshot(ordersCollection(), (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export function subscribePendingOrders(callback, onError = console.error) {
  return onSnapshot(query(ordersCollection(), where("status", "==", "pending")), (snapshot) => callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))), onError);
}

export async function syncOrderStatus() {
  return true;
}
