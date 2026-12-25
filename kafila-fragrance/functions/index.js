import { initializeApp } from "firebase-admin/app";
import { FieldValue, Timestamp, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

initializeApp();
const db = getFirestore();

const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const orderRef = (storeId, orderId) => db.doc(`stores/${storeId}/orders/${orderId}`);
const productRef = (storeId, productId) => db.doc(`stores/${storeId}/products/${productId}`);
const movementRef = (storeId) => db.collection(`stores/${storeId}/inventoryMovements`).doc();
const activityRef = (storeId) => db.collection(`stores/${storeId}/activityLogs`).doc();

async function requireRole(request, storeId, permittedRoles) {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in before working with business records.");
  if (typeof storeId !== "string" || !storeId) throw new HttpsError("invalid-argument", "A business workspace is required.");
  const storeSnapshot = await db.doc(`stores/${storeId}`).get();
  if (!storeSnapshot.exists) throw new HttpsError("not-found", "Business workspace not found.");
  if (storeSnapshot.data().ownerUid === uid) return { uid, name: request.auth.token.name || request.auth.token.email || "Business owner" };
  const memberSnapshot = await db.doc(`stores/${storeId}/members/${uid}`).get();
  const member = memberSnapshot.data();
  if (!memberSnapshot.exists || !member.active || !permittedRoles.includes(member.role)) {
    throw new HttpsError("permission-denied", "Your business role does not allow this action.");
  }
  return { uid, name: member.displayName || request.auth.token.name || request.auth.token.email || member.email || "Team member" };
}

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    throw new HttpsError("invalid-argument", "Add between one and 100 products to an order.");
  }
  const quantities = new Map();
  for (const item of items) {
    if (!item || typeof item !== "object") {
      throw new HttpsError("invalid-argument", "Each selected product must be a valid order item.");
    }
    const productId = String(item.productId || "");
    const qty = Number(item.qty);
    if (!productId || !Number.isSafeInteger(qty) || qty <= 0) {
      throw new HttpsError("invalid-argument", "Each selected product needs a valid positive whole-number quantity.");
    }
    quantities.set(productId, (quantities.get(productId) || 0) + qty);
  }
  return [...quantities.entries()].map(([productId, qty]) => ({ productId, qty }));
}

async function buildItems(transaction, storeId, requestedItems, oldItems = []) {
  const oldQuantities = new Map(oldItems.map((item) => [item.productId, Number(item.qty)]));
  const refs = requestedItems.map((item) => productRef(storeId, item.productId));
  const snapshots = [];
  for (const ref of refs) snapshots.push(await transaction.get(ref));
  return requestedItems.map((item, index) => {
    const snapshot = snapshots[index];
    if (!snapshot.exists()) throw new HttpsError("not-found", "A selected product is no longer available.");
    const product = snapshot.data();
    const unitPriceValue = Number(product.unitPrice);
    if (!Number.isFinite(unitPriceValue) || unitPriceValue < 0) {
      throw new HttpsError("failed-precondition", `The price for ${product.name || "a selected product"} is invalid.`);
    }
    const availableStock = Number(product.stockQty || 0) - Number(product.reservedQty || 0);
    const previousQty = oldQuantities.get(item.productId) || 0;
    if (Number(product.reservedQty || 0) < previousQty) {
      throw new HttpsError("failed-precondition", `The stock reservation for ${product.name} is no longer available.`);
    }
    const extraReservation = item.qty - previousQty;
    if (extraReservation > availableStock) throw new HttpsError("failed-precondition", `There is not enough available stock for ${product.name}.`);
    const unitPrice = money(unitPriceValue);
    return {
      productId: item.productId,
      name: product.name,
      sku: product.sku || "",
      sizeMl: Number(product.sizeMl || 0),
      unitPrice,
      purchaseCost: money(product.purchasePrice || 0),
      qty: item.qty,
      lineTotal: money(unitPrice * item.qty),
      reservedQty: Number(product.reservedQty || 0),
      stockQty: Number(product.stockQty || 0),
    };
  });
}

export const submitStoreOrder = onCall(async (request) => {
  const data = request.data || {};
  const actor = await requireRole(request, data.storeId, ["Manager", "Sales Staff"]);
  const requestedItems = normalizeItems(data.items);
  const buyerName = String(data.buyerName || "").trim();
  const idempotencyKey = String(data.idempotencyKey || "");
  const orderType = data.orderType;
  if (!buyerName) throw new HttpsError("invalid-argument", "Enter the customer or business name.");
  if (!/^[A-Za-z0-9_-]{10,100}$/.test(idempotencyKey)) throw new HttpsError("invalid-argument", "The order submission key is invalid.");
  if (!["stock", "credit", "tester"].includes(orderType)) throw new HttpsError("invalid-argument", "Choose a valid order type.");
  const storeId = data.storeId;
  const ref = orderRef(storeId, idempotencyKey);
  const receiptNo = `NX-${Date.now().toString(36).toUpperCase()}-${idempotencyKey.slice(0, 6).toUpperCase()}`;
  const date = Timestamp.now();
  const amountPaid = Number(data.paidAmount || 0);
  if (!Number.isFinite(amountPaid) || amountPaid < 0) throw new HttpsError("invalid-argument", "Enter a valid amount paid.");
  const storeDocument = db.doc(`stores/${storeId}`);

  const createdId = await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    if (existing.exists()) return ref.id;
    const [storeSnapshot, pendingOrders] = await Promise.all([
      transaction.get(storeDocument),
      transaction.get(db.collection(`stores/${storeId}/orders`).where("status", "==", "pending").limit(1)),
    ]);
    if (!storeSnapshot.exists()) throw new HttpsError("not-found", "Business workspace not found.");
    if (pendingOrders.size || storeSnapshot.data().activePendingOrderId) {
      throw new HttpsError("failed-precondition", "Resolve the current pending order before creating another order.");
    }
    const items = await buildItems(transaction, storeId, requestedItems);
    const totalAmount = money(items.reduce((total, item) => total + item.lineTotal, 0));
    if (amountPaid > totalAmount) throw new HttpsError("invalid-argument", "The amount paid cannot exceed the order total.");
    const movements = items.map(() => movementRef(storeId));
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      transaction.update(productRef(storeId, item.productId), {
        reservedQty: item.reservedQty + item.qty,
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.set(movements[index], {
        productId: item.productId,
        productName: item.name,
        quantity: item.qty,
        movementType: "order_reservation",
        direction: "reserved",
        reason: `Reserved for order ${receiptNo}`,
        relatedOrderId: ref.id,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: actor,
      });
    }
    const remainingBalance = money(totalAmount - amountPaid);
    const storedItems = items.map((item) => Object.fromEntries(
      Object.entries(item).filter(([key]) => key !== "reservedQty" && key !== "stockQty"),
    ));
    transaction.create(ref, {
      receiptNo,
      idempotencyKey,
      buyerName,
      buyerPhone: String(data.buyerPhone || "").trim(),
      buyerNote: String(data.buyerNote || "").trim(),
      customerId: String(data.customerId || ""),
      orderType,
      orderPurpose: String(data.orderPurpose || "sale"),
      paymentMethod: String(data.paymentMethod || "Cash"),
      paymentStatus: remainingBalance === 0 ? "Paid" : amountPaid > 0 ? "Partially Paid" : "Unpaid",
      paidAmount: money(amountPaid),
      remainingBalance,
      status: "pending",
      items: storedItems,
      totalAmount,
      locked: false,
      createdAt: date,
      resolvedAt: null,
      createdBy: actor,
    });
    transaction.update(storeDocument, { activePendingOrderId: ref.id, updatedAt: FieldValue.serverTimestamp() });
    transaction.create(activityRef(storeId), {
      action: "order_created",
      collectionName: "orders",
      recordId: ref.id,
      recordLabel: receiptNo,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: actor,
    });
    return ref.id;
  });
  return { orderId: createdId, receiptNo };
});

export const editPendingStoreOrder = onCall(async (request) => {
  const data = request.data || {};
  const actor = await requireRole(request, data.storeId, ["Manager", "Sales Staff"]);
  const storeId = data.storeId;
  const ref = orderRef(storeId, data.orderId);
  const requestedItems = normalizeItems(data.items);
  const buyerName = String(data.buyerName || "").trim();
  if (!buyerName) throw new HttpsError("invalid-argument", "Enter the customer or business name.");
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new HttpsError("not-found", "Order not found.");
    const order = snapshot.data();
    if (order.status !== "pending" || order.locked) throw new HttpsError("failed-precondition", "Resolved orders cannot be edited.");
    const items = await buildItems(transaction, storeId, requestedItems, order.items);
    const oldQuantities = new Map(order.items.map((item) => [item.productId, Number(item.qty)]));
    const allProductIds = [...new Set([...order.items.map((item) => item.productId), ...items.map((item) => item.productId)])];
    const currentSnapshots = new Map(items.map((item) => [item.productId, item]));
    const oldOnly = allProductIds.filter((productId) => !currentSnapshots.has(productId));
    const oldOnlySnapshots = [];
    for (const productId of oldOnly) oldOnlySnapshots.push(await transaction.get(productRef(storeId, productId)));
    oldOnly.forEach((productId, index) => {
      if (!oldOnlySnapshots[index].exists()) throw new HttpsError("not-found", "A previously ordered product no longer exists.");
      const product = oldOnlySnapshots[index].data();
      if (Number(product.reservedQty || 0) < (oldQuantities.get(productId) || 0)) {
        throw new HttpsError("failed-precondition", `The stock reservation for ${product.name} is no longer available.`);
      }
      currentSnapshots.set(productId, {
        productId,
        name: product.name,
        reservedQty: Number(product.reservedQty || 0),
        qty: 0,
      });
    });
    const nextQuantities = new Map(items.map((item) => [item.productId, Number(item.qty)]));
    for (const productId of allProductIds) {
      const product = currentSnapshots.get(productId);
      const next = nextQuantities.get(productId) || 0;
      const previous = oldQuantities.get(productId) || 0;
      const delta = next - previous;
      if (!delta) continue;
      transaction.update(productRef(storeId, productId), {
        reservedQty: product.reservedQty + delta,
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(movementRef(storeId), {
        productId,
        productName: product.name,
        quantity: Math.abs(delta),
        movementType: "reservation_adjustment",
        direction: delta > 0 ? "reserved" : "released",
        reason: `Pending order ${order.receiptNo} edited`,
        relatedOrderId: ref.id,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: actor,
      });
    }
    const totalAmount = money(items.reduce((total, item) => total + item.lineTotal, 0));
    const paidAmount = Number(data.paidAmount || 0);
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalAmount) {
      throw new HttpsError("invalid-argument", "The amount paid must be between zero and the order total.");
    }
    const remainingBalance = money(totalAmount - paidAmount);
    const storedItems = items.map((item) => Object.fromEntries(
      Object.entries(item).filter(([key]) => key !== "reservedQty" && key !== "stockQty"),
    ));
    transaction.update(ref, {
      buyerName,
      buyerPhone: String(data.buyerPhone || "").trim(),
      buyerNote: String(data.buyerNote || "").trim(),
      customerId: String(data.customerId || ""),
      orderType: ["stock", "credit", "tester"].includes(data.orderType) ? data.orderType : order.orderType,
      orderPurpose: String(data.orderPurpose || "sale"),
      paymentMethod: String(data.paymentMethod || "Cash"),
      paymentStatus: remainingBalance === 0 ? "Paid" : paidAmount > 0 ? "Partially Paid" : "Unpaid",
      paidAmount,
      remainingBalance,
      items: storedItems,
      totalAmount,
    });
    transaction.create(activityRef(storeId), {
      action: "pending_order_edited",
      collectionName: "orders",
      recordId: ref.id,
      recordLabel: order.receiptNo,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: actor,
    });
  });
  return { orderId: ref.id };
});

export const resolveStoreOrder = onCall(async (request) => {
  const data = request.data || {};
  const actor = await requireRole(request, data.storeId, ["Manager"]);
  const storeId = data.storeId;
  const ref = orderRef(storeId, data.orderId);
  const action = data.action;
  if (!["approve", "cancel", "complete"].includes(action)) throw new HttpsError("invalid-argument", "Choose a valid order action.");

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new HttpsError("not-found", "Order not found.");
    const order = snapshot.data();
    if (action === "complete") {
      if (order.status !== "approved" || !order.locked) throw new HttpsError("failed-precondition", "Only approved orders can be marked completed.");
      transaction.update(ref, { status: "completed", completedAt: FieldValue.serverTimestamp(), completedBy: actor });
      transaction.create(activityRef(storeId), {
        action: "order_completed", collectionName: "orders", recordId: ref.id,
        recordLabel: order.receiptNo, createdAt: FieldValue.serverTimestamp(), createdBy: actor,
      });
      return;
    }
    if (order.status !== "pending" || order.locked) throw new HttpsError("failed-precondition", "Only pending orders can be approved or cancelled.");
    const storeDocument = db.doc(`stores/${storeId}`);
    const storeSnapshot = await transaction.get(storeDocument);
    if (!storeSnapshot.exists()) throw new HttpsError("not-found", "Business workspace not found.");
    const store = storeSnapshot.data();
    const refs = order.items.map((item) => productRef(storeId, item.productId));
    const productSnapshots = [];
    for (const product of refs) productSnapshots.push(await transaction.get(product));
    let customerRef = null;
    let customerSnapshot = null;
    if (action === "approve" && order.customerId) {
      customerRef = db.doc(`stores/${storeId}/customers/${order.customerId}`);
      customerSnapshot = await transaction.get(customerRef);
      if (!customerSnapshot.exists()) throw new HttpsError("not-found", "The customer on this order no longer exists.");
    }
    let receiptDocument = null;
    if (action === "approve") {
      receiptDocument = db.doc(`stores/${storeId}/receipts/${ref.id}`);
      const receiptSnapshot = await transaction.get(receiptDocument);
      if (receiptSnapshot.exists()) throw new HttpsError("already-exists", "A receipt already exists for this order.");
    }
    const movements = order.items.map(() => movementRef(storeId));
    const timestamp = Timestamp.now();
    for (let index = 0; index < order.items.length; index += 1) {
      const item = order.items[index];
      const productSnapshot = productSnapshots[index];
      if (!productSnapshot.exists()) throw new HttpsError("not-found", `Product ${item.name} no longer exists.`);
      const product = productSnapshot.data();
      if (Number(product.reservedQty || 0) < Number(item.qty)) throw new HttpsError("failed-precondition", `The stock reservation for ${item.name} is no longer available.`);
      if (action === "approve" && Number(product.stockQty || 0) < Number(item.qty)) throw new HttpsError("failed-precondition", `There is not enough stock for ${item.name}.`);
    }
    for (let index = 0; index < order.items.length; index += 1) {
      const item = order.items[index];
      const product = productSnapshots[index].data();
      const nextReserved = Number(product.reservedQty || 0) - Number(item.qty);
      transaction.update(refs[index], action === "approve" ? {
        stockQty: Number(product.stockQty || 0) - Number(item.qty),
        reservedQty: nextReserved,
        soldQty: Number(product.soldQty || 0) + Number(item.qty),
        updatedAt: FieldValue.serverTimestamp(),
      } : {
        reservedQty: nextReserved,
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(movements[index], {
        productId: item.productId,
        productName: item.name,
        quantity: Number(item.qty),
        movementType: action === "approve" ? "sale" : "reservation_release",
        direction: action === "approve" ? "out" : "released",
        reason: `${action === "approve" ? "Approved" : "Cancelled"} order ${order.receiptNo}`,
        relatedOrderId: ref.id,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: actor,
      });
    }
    if (action === "approve") {
      transaction.update(ref, { status: "approved", locked: true, resolvedAt: timestamp });
      if (store.activePendingOrderId === ref.id) {
        transaction.update(storeDocument, { activePendingOrderId: "", updatedAt: FieldValue.serverTimestamp() });
      }
      if (customerRef) {
        transaction.update(customerRef, {
          outstandingBalance: money(Number(customerSnapshot.data().outstandingBalance || 0) + Number(order.remainingBalance || 0)),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      transaction.create(receiptDocument, {
        receiptNo: order.receiptNo,
        orderId: ref.id,
        orderSnapshot: { ...order, status: "approved", locked: true, resolvedAt: timestamp },
        storeSnapshot: {
          name: store.name,
          logoUrl: store.logoUrl || "",
          logoPublicId: store.logoPublicId || "",
          address: store.address || "",
          city: store.city || "",
          country: store.country || "",
          email: store.email || "",
          phone: store.phone || "",
          currency: store.currency || "USD",
          brandColor: store.brandColor || "#2563EB",
          nameFont: store.nameFont || "sans",
        },
        createdAt: FieldValue.serverTimestamp(),
        createdBy: actor,
      });
    } else {
      transaction.update(ref, { status: "cancelled", locked: true, resolvedAt: timestamp });
      if (storeSnapshot.data().activePendingOrderId === ref.id) {
        transaction.update(storeDocument, { activePendingOrderId: "", updatedAt: FieldValue.serverTimestamp() });
      }
    }
    transaction.create(activityRef(storeId), {
      action: action === "approve" ? "order_approved" : "order_cancelled",
      collectionName: "orders",
      recordId: ref.id,
      recordLabel: order.receiptNo,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: actor,
    });
  });
  return { orderId: ref.id, status: action === "approve" ? "approved" : action === "cancel" ? "cancelled" : "completed" };
});
