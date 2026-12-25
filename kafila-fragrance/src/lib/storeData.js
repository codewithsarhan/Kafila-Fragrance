import {
  collection, doc, getDoc, onSnapshot, runTransaction, serverTimestamp, Timestamp,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { formatCustomerCode, roundMoney } from "./format";
import { createNotification } from "./businessData";

const productsRef = (storeId) => collection(db, "stores", storeId, "products");
const ordersRef = (storeId) => collection(db, "stores", storeId, "orders");
const productRef = (storeId, productId) => doc(db, "stores", storeId, "products", productId);
const movementsRef = (storeId) => collection(db, "stores", storeId, "inventoryMovements");

export function subscribeProducts(storeId, callback, onError) {
  return onSnapshot(productsRef(storeId), (snapshot) => {
    callback(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))
      .sort((a, b) => String(a.name).localeCompare(String(b.name))));
  }, onError);
}

export function subscribeOrders(storeId, callback, onError) {
  return onSnapshot(ordersRef(storeId), (snapshot) => {
    callback(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
  }, onError);
}

export async function createStore(ownerUid, fields) {
  const ref = doc(collection(db, "stores"));
  const now = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(ref, { ...fields, ownerUid, createdAt: now, updatedAt: now });
  await batch.commit();
  return ref.id;
}

export async function saveStore(storeId, changes) {
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.update(doc(db, "stores", storeId), { ...changes, updatedAt: now });
  batch.set(doc(collection(db, "stores", storeId, "activityLogs")), {
    action: "business_settings_updated",
    collectionName: "settings",
    recordId: storeId,
    createdAt: now,
    createdBy: { uid: auth.currentUser?.uid || "", name: auth.currentUser?.displayName || auth.currentUser?.email || "" },
  });
  await batch.commit();
}

function recordActor() {
  const user = auth.currentUser;
  const uid = user?.uid || "";
  return {
    uid,
    name: user?.displayName || user?.email || uid || "Unknown user",
  };
}

export async function createProduct(storeId, product) {
  const actor = recordActor();
  const received = Number(product.stockQty) || 0;
  const ref = doc(productsRef(storeId));
  const movementRef = doc(movementsRef(storeId));
  const activityRef = doc(collection(db, "stores", storeId, "activityLogs"));
  const now = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(ref, {
    ...product,
    sku: String(product.sku || "").trim(),
    brand: String(product.brand || "").trim(),
    category: String(product.category || "").trim(),
    variant: String(product.variant || "").trim(),
    supplier: String(product.supplier || "").trim(),
    sizeMl: Number(product.sizeMl) || 0,
    unitPrice: roundMoney(product.unitPrice),
    purchasePrice: roundMoney(product.purchasePrice || 0),
    stockQty: received,
    initialStockQty: received,
    soldQty: 0,
    reservedQty: 0,
    lowStockThreshold: Number(product.lowStockThreshold ?? 5),
    status: product.status || "active",
    imageFit: product.imageFit || "cover",
    zoom: Number(product.zoom) || 1,
    posX: Number(product.posX) || 50,
    posY: Number(product.posY) || 50,
    archived: false,
    createdAt: now,
    updatedAt: now,
  });
  if (received > 0) batch.set(movementRef, {
    productId: ref.id, productName: product.name, quantity: received,
    movementType: "initial_stock", direction: "in", reason: "Initial product stock",
    createdAt: now, createdBy: actor,
  });
  batch.set(activityRef, {
    action: "product_created", collectionName: "products", recordId: ref.id,
    recordLabel: product.name, createdAt: now, createdBy: actor,
  });
  await batch.commit();
  if (received <= 5) {
    await createNotification(storeId, {
      type: received <= 0 ? "out_of_stock" : "low_stock",
      category: "Stock",
      title: received <= 0 ? "Out of stock" : "Low stock alert",
      message: `${product.name} has ${received} available unit(s).`,
      relatedId: ref.id,
    });
  }
  return ref;
}

export async function editProduct(storeId, productId, changes) {
  const actor = recordActor();
  const hasStockUpdate = changes.stockQty !== undefined && changes.stockQty !== "";
  const protectedFields = new Set([
    "id", "stockQty", "initialStockQty", "soldQty", "reservedQty", "createdAt",
    "updatedAt", "createdBy", "updatedBy", "archived", "archivedAt",
  ]);
  const editable = Object.fromEntries(
    Object.entries(changes).filter(([key]) => !protectedFields.has(key)),
  );
  const now = serverTimestamp();
  const activityRef = doc(collection(db, "stores", storeId, "activityLogs"));
  const ref = productRef(storeId, productId);
  let lowStockSummary = null;
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("This product no longer exists.");
    const current = snapshot.data();
    const updateData = {
      ...editable,
      sku: String(editable.sku ?? current.sku ?? "").trim(),
      brand: String(editable.brand ?? current.brand ?? "").trim(),
      category: String(editable.category ?? current.category ?? "").trim(),
      variant: String(editable.variant ?? current.variant ?? "").trim(),
      supplier: String(editable.supplier ?? current.supplier ?? "").trim(),
      sizeMl: Number(editable.sizeMl ?? current.sizeMl ?? 0) || 0,
      unitPrice: roundMoney(editable.unitPrice ?? current.unitPrice ?? 0),
      purchasePrice: roundMoney(editable.purchasePrice ?? current.purchasePrice ?? 0),
      lowStockThreshold: Number(editable.lowStockThreshold ?? current.lowStockThreshold ?? 5),
      updatedAt: now,
    };
    const reservedQty = Number(current.reservedQty || 0);
    let nextStock = Number(current.stockQty || 0);
    if (hasStockUpdate) {
      const requestedStock = Number(changes.stockQty);
      if (!Number.isInteger(requestedStock) || requestedStock < 0) {
        throw new Error("Stock quantity must be a whole number of zero or more.");
      }
      if (requestedStock < reservedQty) {
        throw new Error(`Stock cannot be set below ${reservedQty} reserved unit(s) for pending orders.`);
      }
      nextStock = requestedStock;
      updateData.stockQty = requestedStock;
      if (requestedStock > Number(current.initialStockQty || 0)) {
        updateData.initialStockQty = requestedStock;
      }
    }
    transaction.update(ref, updateData);
    transaction.set(activityRef, {
      action: "product_updated", collectionName: "products", recordId: productId,
      recordLabel: updateData.name || current.name, createdAt: now, createdBy: actor,
    });
    const available = nextStock - reservedQty;
    if (hasStockUpdate && available <= 5) {
      lowStockSummary = { name: updateData.name || current.name, available };
    }
  });
  if (lowStockSummary) {
    await createNotification(storeId, {
      type: lowStockSummary.available <= 0 ? "out_of_stock" : "low_stock",
      category: "Stock",
      title: lowStockSummary.available <= 0 ? "Out of stock" : "Low stock alert",
      message: `${lowStockSummary.name} has ${Math.max(0, lowStockSummary.available)} available unit(s).`,
      relatedId: productId,
    });
  }
}

export async function archiveProduct(storeId, productId) {
  const actor = recordActor();
  const ref = productRef(storeId, productId);
  const activityDocument = doc(collection(db, "stores", storeId, "activityLogs"));
  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("This product no longer exists.");
    const product = snapshot.data();
    const reservedQty = Number(product.reservedQty || 0);
    if (reservedQty > 0) {
      throw new Error(`Cannot archive ${product.name || "this product"} while ${reservedQty} unit(s) are reserved for pending orders. Resolve those pending orders first.`);
    }
    const now = serverTimestamp();
    transaction.update(ref, { archived: true, status: "archived", updatedAt: now });
    transaction.set(activityDocument, {
      action: "product_archived", collectionName: "products", recordId: productId,
      recordLabel: product.name || "", createdAt: now, createdBy: actor,
    });
  });
}

export async function restockProduct(storeId, productId, quantity) {
  const actor = recordActor();
  const amount = Number(quantity);
  if (!Number.isInteger(amount) || amount <= 0) throw new Error("Restock quantity must be a positive whole number.");
  const movementRef = doc(movementsRef(storeId));
  const activityDocument = doc(collection(db, "stores", storeId, "activityLogs"));
  return runTransaction(db, async (transaction) => {
    const ref = productRef(storeId, productId);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("This product no longer exists.");
    const product = snapshot.data();
    const now = serverTimestamp();
    transaction.update(ref, {
      stockQty: Number(product.stockQty || 0) + amount,
      initialStockQty: Number(product.initialStockQty || 0) + amount,
      updatedAt: now,
    });
    transaction.set(movementRef, {
      productId, productName: product.name, quantity: amount,
      movementType: "restock", direction: "in",
      reason: "Manual stock restock", createdAt: now,
      createdBy: actor,
    });
    transaction.set(activityDocument, {
      action: "stock_restocked", collectionName: "inventoryMovements",
      recordId: movementRef.id, recordLabel: product.name,
      createdAt: now, createdBy: actor,
    });
  });
}

export async function updateProductImageSettings(storeId, productId, settings) {
  const actor = recordActor();
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.update(productRef(storeId, productId), {
    imageFit: settings.imageFit,
    zoom: Number(settings.zoom) || 1,
    posX: Number(settings.posX) || 50,
    posY: Number(settings.posY) || 50,
    updatedAt: now,
  });
  batch.set(doc(collection(db, "stores", storeId, "activityLogs")), {
    action: "product_image_framing_updated", collectionName: "products",
    recordId: productId, createdAt: now, createdBy: actor,
  });
  await batch.commit();
}

function prepareItems(items) {
  if (!Array.isArray(items) || !items.length) throw new Error("Add at least one product to the order.");
  const grouped = new Map();
  for (const item of items) {
    const quantity = Number(item.qty);
    if (!item.productId || !Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new Error("Every order quantity must be a positive whole number.");
    }
    const total = (grouped.get(item.productId) || 0) + quantity;
    if (!Number.isSafeInteger(total)) throw new Error("The requested product quantity is too large.");
    grouped.set(item.productId, total);
  }
  if (grouped.size > 100) throw new Error("An order can contain no more than 100 products.");
  return [...grouped].map(([productId, qty]) => ({ productId, qty }));
}

function currentActor() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in again before working with orders.");
  return {
    uid: user.uid,
    name: user.displayName || user.email || "Business owner",
  };
}

function normalizeOrderItems(requestedItems, snapshots, oldItems = []) {
  const oldQuantities = new Map(oldItems.map((item) => [item.productId, Number(item.qty)]));
  return requestedItems.map((item, index) => {
    const snapshot = snapshots[index];
    if (!snapshot.exists()) throw new Error("A selected product is no longer available.");
    const product = snapshot.data();
    const unitPriceValue = Number(product.unitPrice);
    if (!Number.isFinite(unitPriceValue) || unitPriceValue < 0) {
      throw new Error(`The price for ${product.name || "a selected product"} is invalid.`);
    }
    const availableStock = Number(product.stockQty || 0) - Number(product.reservedQty || 0);
    const previousQty = oldQuantities.get(item.productId) || 0;
    if (Number(product.reservedQty || 0) < previousQty) {
      throw new Error(`The stock reservation for ${product.name} is no longer available.`);
    }
    if (item.qty - previousQty > availableStock) {
      throw new Error(`There is not enough available stock for ${product.name}.`);
    }
    const unitPrice = roundMoney(unitPriceValue);
    return {
      productId: item.productId,
      name: product.name,
      sku: product.sku || "",
      sizeMl: Number(product.sizeMl || 0),
      unitPrice,
      purchaseCost: roundMoney(product.purchasePrice || 0),
      qty: item.qty,
      lineTotal: roundMoney(unitPrice * item.qty),
      reservedQty: Number(product.reservedQty || 0),
      stockQty: Number(product.stockQty || 0),
    };
  });
}

function orderItemsForStorage(items) {
  return items.map((entry) => {
    const item = { ...entry };
    delete item.reservedQty;
    delete item.stockQty;
    return item;
  });
}

function orderReferences(storeId, items) {
  return items.map((item) => productRef(storeId, item.productId));
}

function addActivity(transaction, storeId, action, orderId, receiptNo, actor) {
  transaction.set(doc(collection(db, "stores", storeId, "activityLogs")), {
    action,
    collectionName: "orders",
    recordId: orderId,
    recordLabel: receiptNo,
    createdAt: serverTimestamp(),
    createdBy: actor,
  });
}

export async function submitOrder(storeId, details) {
  const actor = currentActor();
  const requestedItems = prepareItems(details.items);
  const buyerName = String(details.buyerName || "").trim();
  if (!buyerName) throw new Error("Enter the customer or business name.");
  if (!["stock", "credit", "tester"].includes(details.orderType)) {
    throw new Error("Choose a valid order type.");
  }
  const rawKey = String(details.idempotencyKey || "").trim();
  const idempotencyKey = /^[A-Za-z0-9_-]{10,100}$/.test(rawKey) ? rawKey : crypto.randomUUID();
  const ref = doc(ordersRef(storeId), idempotencyKey);
  const storeDocument = doc(db, "stores", storeId);
  const movements = requestedItems.map(() => doc(movementsRef(storeId)));
  const now = Timestamp.now();
  const amountPaid = Number(details.paidAmount || 0);
  if (!Number.isFinite(amountPaid) || amountPaid < 0) throw new Error("Enter a valid amount paid.");

  const summary = await runTransaction(db, async (transaction) => {
    const [existing, storeSnapshot] = await Promise.all([
      transaction.get(ref),
      transaction.get(storeDocument),
    ]);
    if (existing.exists()) {
      const existingData = existing.data();
      return {
        orderId: ref.id,
        receiptNo: existingData.receiptNo,
        customerCode: existingData.customerCode || formatCustomerCode(existingData.customerId || ref.id),
        totalAmount: Number(existingData.totalAmount || 0),
        duplicate: true,
      };
    }
    if (!storeSnapshot.exists()) throw new Error("Business workspace not found.");
    const activePendingOrderId = storeSnapshot.data().activePendingOrderId;
    if (activePendingOrderId && activePendingOrderId !== ref.id) {
      const pendingSnapshot = await transaction.get(doc(ordersRef(storeId), activePendingOrderId));
      if (pendingSnapshot.exists() && pendingSnapshot.data().status === "pending") {
        throw new Error("Resolve the current pending order before creating another order.");
      }
    }

    const customerRef = details.customerId
      ? doc(db, "stores", storeId, "customers", String(details.customerId))
      : null;
    const customerSnapshot = customerRef ? await transaction.get(customerRef) : null;
    if (customerRef && !customerSnapshot.exists()) {
      throw new Error("The selected customer no longer exists.");
    }
    const customerCode = String(
      details.customerCode
      || customerSnapshot?.data()?.customerCode
      || formatCustomerCode(details.customerId || ref.id),
    );

    const refs = orderReferences(storeId, requestedItems);
    const snapshots = await Promise.all(refs.map((product) => transaction.get(product)));
    const items = normalizeOrderItems(requestedItems, snapshots);
    const totalAmount = roundMoney(items.reduce((total, item) => total + item.lineTotal, 0));
    if (amountPaid > totalAmount) throw new Error("The amount paid cannot exceed the order total.");

    const lowStockAlerts = [];
    items.forEach((item, index) => {
      const nextReserved = item.reservedQty + item.qty;
      const nextAvailable = item.stockQty - nextReserved;
      if (nextAvailable <= 5) {
        lowStockAlerts.push({ productId: item.productId, name: item.name, available: nextAvailable });
      }
      transaction.update(refs[index], {
        reservedQty: nextReserved,
        updatedAt: serverTimestamp(),
      });
      transaction.set(movements[index], {
        productId: item.productId,
        productName: item.name,
        quantity: item.qty,
        movementType: "order_reservation",
        direction: "reserved",
        reason: `Reserved for order ${idempotencyKey}`,
        relatedOrderId: ref.id,
        createdAt: serverTimestamp(),
        createdBy: actor,
      });
    });

    const remainingBalance = roundMoney(totalAmount - amountPaid);
    const receiptNo = `KF-${now.toMillis().toString(36).toUpperCase()}-${idempotencyKey.slice(0, 6).toUpperCase()}`;
    transaction.set(ref, {
      receiptNo,
      idempotencyKey,
      buyerName,
      buyerPhone: String(details.buyerPhone || "").trim(),
      buyerNote: String(details.buyerNote || "").trim(),
      customerId: String(details.customerId || ""),
      customerCode,
      orderType: details.orderType,
      orderPurpose: String(details.orderPurpose || "sale"),
      paymentMethod: String(details.paymentMethod || "Cash"),
      paymentStatus: remainingBalance === 0 ? "Paid" : amountPaid > 0 ? "Partially Paid" : "Unpaid",
      paidAmount: roundMoney(amountPaid),
      remainingBalance,
      status: "pending",
      items: orderItemsForStorage(items),
      totalAmount,
      locked: false,
      createdAt: serverTimestamp(),
      resolvedAt: null,
      createdBy: actor,
    });
    transaction.update(storeDocument, {
      activePendingOrderId: ref.id,
      updatedAt: serverTimestamp(),
    });
    addActivity(transaction, storeId, "order_created", ref.id, receiptNo, actor);
    return { orderId: ref.id, receiptNo, customerCode, totalAmount, lowStockAlerts, duplicate: false };
  });

  if (!summary.duplicate) {
    await createNotification(storeId, {
      type: "order_pending",
      category: "Order",
      title: "New pending order",
      message: `${summary.receiptNo} from ${buyerName} (${summary.customerCode}) — ${summary.totalAmount.toFixed(2)}.`,
      relatedId: summary.orderId,
      customerCode: summary.customerCode,
    });
    for (const alert of summary.lowStockAlerts || []) {
      await createNotification(storeId, {
        type: alert.available <= 0 ? "out_of_stock" : "low_stock",
        category: "Stock",
        title: alert.available <= 0 ? "Out of stock" : "Low stock alert",
        message: `${alert.name} has ${Math.max(0, alert.available)} available unit(s).`,
        relatedId: alert.productId,
      });
    }
  }
  return summary;
}

export async function editPendingOrder(storeId, orderId, details) {
  const actor = currentActor();
  const requestedItems = prepareItems(details.items);
  const buyerName = String(details.buyerName || "").trim();
  if (!buyerName) throw new Error("Enter the customer or business name.");
  const ref = doc(ordersRef(storeId), orderId);
  const activityRef = doc(collection(db, "stores", storeId, "activityLogs"));

  await runTransaction(db, async (transaction) => {
    const orderSnapshot = await transaction.get(ref);
    if (!orderSnapshot.exists()) throw new Error("Order not found.");
    const order = orderSnapshot.data();
    if (order.status !== "pending" || order.locked) {
      throw new Error("Resolved orders cannot be edited.");
    }
    const oldItems = Array.isArray(order.items) ? order.items : [];
    const allProductIds = [...new Set([
      ...oldItems.map((item) => item.productId),
      ...requestedItems.map((item) => item.productId),
    ])];
    const refs = allProductIds.map((productId) => productRef(storeId, productId));
    const snapshots = await Promise.all(refs.map((product) => transaction.get(product)));
    const snapshotsById = new Map(allProductIds.map((productId, index) => [productId, snapshots[index]]));

    const items = requestedItems.map((item) => {
      const snapshot = snapshotsById.get(item.productId);
      if (!snapshot?.exists()) throw new Error("A selected product is no longer available.");
      return item;
    });
    const normalized = normalizeOrderItems(
      items,
      items.map((item) => snapshotsById.get(item.productId)),
      oldItems,
    );
    const oldQuantities = new Map(oldItems.map((item) => [item.productId, Number(item.qty)]));
    const nextQuantities = new Map(normalized.map((item) => [item.productId, item.qty]));
    const productsById = new Map(normalized.map((item) => [item.productId, item]));

    for (const productId of allProductIds) {
      const snapshot = snapshotsById.get(productId);
      if (!snapshot?.exists()) throw new Error("A previously ordered product no longer exists.");
      const product = productsById.get(productId) || {
        name: snapshot.data().name,
        reservedQty: Number(snapshot.data().reservedQty || 0),
      };
      const previousQty = oldQuantities.get(productId) || 0;
      const nextQty = nextQuantities.get(productId) || 0;
      const delta = nextQty - previousQty;
      if (Number(snapshot.data().reservedQty || 0) < previousQty) {
        throw new Error(`The stock reservation for ${product.name} is no longer available.`);
      }
      if (delta) {
        transaction.update(productRef(storeId, productId), {
          reservedQty: Number(snapshot.data().reservedQty || 0) + delta,
          updatedAt: serverTimestamp(),
        });
        transaction.set(doc(movementsRef(storeId)), {
          productId,
          productName: product.name,
          quantity: Math.abs(delta),
          movementType: "reservation_adjustment",
          direction: delta > 0 ? "reserved" : "released",
          reason: `Pending order ${order.receiptNo} edited`,
          relatedOrderId: ref.id,
          createdAt: serverTimestamp(),
          createdBy: actor,
        });
      }
    }

    const totalAmount = roundMoney(normalized.reduce((total, item) => total + item.lineTotal, 0));
    const paidAmount = Number(details.paidAmount || 0);
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalAmount) {
      throw new Error("The amount paid must be between zero and the order total.");
    }
    const remainingBalance = roundMoney(totalAmount - paidAmount);
    transaction.update(ref, {
      buyerName,
      buyerPhone: String(details.buyerPhone || "").trim(),
      buyerNote: String(details.buyerNote || "").trim(),
      customerId: String(details.customerId || ""),
      orderType: ["stock", "credit", "tester"].includes(details.orderType) ? details.orderType : order.orderType,
      orderPurpose: String(details.orderPurpose || "sale"),
      paymentMethod: String(details.paymentMethod || "Cash"),
      paymentStatus: remainingBalance === 0 ? "Paid" : paidAmount > 0 ? "Partially Paid" : "Unpaid",
      paidAmount: roundMoney(paidAmount),
      remainingBalance,
      items: orderItemsForStorage(normalized),
      totalAmount,
    });
    transaction.set(activityRef, {
      action: "pending_order_edited",
      collectionName: "orders",
      recordId: ref.id,
      recordLabel: order.receiptNo,
      createdAt: serverTimestamp(),
      createdBy: actor,
    });
  });
}

export async function approveOrder(storeId, orderId) {
  return resolveOrder(storeId, orderId, "approve");
}

export async function cancelOrder(storeId, orderId) {
  return resolveOrder(storeId, orderId, "cancel");
}

export async function completeOrder(storeId, orderId) {
  return resolveOrder(storeId, orderId, "complete");
}

async function resolveOrder(storeId, orderId, action) {
  const actor = currentActor();
  const ref = doc(ordersRef(storeId), orderId);
  const storeDocument = doc(db, "stores", storeId);
  const activityRef = doc(collection(db, "stores", storeId, "activityLogs"));

  const result = await runTransaction(db, async (transaction) => {
    const orderSnapshot = await transaction.get(ref);
    if (!orderSnapshot.exists()) throw new Error("Order not found.");
    const order = orderSnapshot.data();
    if (action === "complete") {
      if (order.status !== "approved" || !order.locked) {
        throw new Error("Only approved orders can be marked completed.");
      }
      transaction.update(ref, {
        status: "completed",
        completedAt: serverTimestamp(),
        completedBy: actor,
      });
      transaction.set(activityRef, {
        action: "order_completed",
        collectionName: "orders",
        recordId: ref.id,
        recordLabel: order.receiptNo,
        createdAt: serverTimestamp(),
        createdBy: actor,
      });
      return { orderId: ref.id, status: "completed" };
    }
    if (!["approve", "cancel"].includes(action)) throw new Error("Choose a valid order action.");
    if (order.status !== "pending" || order.locked) {
      throw new Error("Only pending orders can be approved or cancelled.");
    }

    const storeSnapshot = await transaction.get(storeDocument);
    if (!storeSnapshot.exists()) throw new Error("Business workspace not found.");
    const store = storeSnapshot.data();
    const refs = orderItemsForStorage(order.items || []).map((item) => productRef(storeId, item.productId));
    const productSnapshots = await Promise.all(refs.map((product) => transaction.get(product)));
    const customerRef = action === "approve" && order.customerId
      ? doc(db, "stores", storeId, "customers", order.customerId)
      : null;
    const customerSnapshot = customerRef ? await transaction.get(customerRef) : null;
    const receiptRef = doc(db, "stores", storeId, "receipts", ref.id);
    const receiptSnapshot = await transaction.get(receiptRef);
    if (action === "approve" && receiptSnapshot.exists()) {
      throw new Error("A receipt already exists for this order.");
    }
    const customerCode = String(
      order.customerCode
      || customerSnapshot?.data()?.customerCode
      || formatCustomerCode(order.customerId || ref.id),
    );
    let nextOutstanding = null;
    if (customerRef) {
      if (!customerSnapshot?.exists()) {
        throw new Error("The customer on this order no longer exists.");
      }
      const remainingBalance = roundMoney(Number(order.remainingBalance || 0));
      if (order.orderType !== "tester" && remainingBalance > 0) {
        const customer = customerSnapshot.data();
        const currentOutstanding = roundMoney(Number(customer.outstandingBalance || 0));
        const creditLimit = Number(customer.creditLimit || 0);
        nextOutstanding = roundMoney(currentOutstanding + remainingBalance);
        if (creditLimit > 0 && nextOutstanding > creditLimit) {
          throw new Error(`Approving this order would exceed ${customer.businessName || customer.name || "this customer"}'s credit limit (${creditLimit.toFixed(2)}).`);
        }
      }
    }
    for (let index = 0; index < order.items.length; index += 1) {
      const item = order.items[index];
      const productSnapshot = productSnapshots[index];
      if (!productSnapshot.exists()) throw new Error(`Product ${item.name} no longer exists.`);
      const product = productSnapshot.data();
      if (Number(product.reservedQty || 0) < Number(item.qty)) {
        throw new Error(`The stock reservation for ${item.name} is no longer available.`);
      }
      if (action === "approve" && Number(product.stockQty || 0) < Number(item.qty)) {
        throw new Error(`There is not enough stock for ${item.name}.`);
      }
    }

    const lowStockAlerts = [];
    for (let index = 0; index < order.items.length; index += 1) {
      const item = order.items[index];
      const product = productSnapshots[index].data();
      const nextReserved = Number(product.reservedQty || 0) - Number(item.qty);
      const nextStock = action === "approve" ? Number(product.stockQty || 0) - Number(item.qty) : Number(product.stockQty || 0);
      if (action === "approve" && nextStock - nextReserved <= 5) {
        lowStockAlerts.push({ productId: item.productId, name: item.name, available: nextStock - nextReserved });
      }
      transaction.update(refs[index], action === "approve" ? {
        stockQty: nextStock,
        reservedQty: nextReserved,
        soldQty: Number(product.soldQty || 0) + Number(item.qty),
        updatedAt: serverTimestamp(),
      } : {
        reservedQty: nextReserved,
        updatedAt: serverTimestamp(),
      });
      transaction.set(doc(movementsRef(storeId)), {
        productId: item.productId,
        productName: item.name,
        quantity: Number(item.qty),
        movementType: action === "approve" ? "sale" : "reservation_release",
        direction: action === "approve" ? "out" : "released",
        reason: `${action === "approve" ? "Approved" : "Cancelled"} order ${order.receiptNo}`,
        relatedOrderId: ref.id,
        createdAt: serverTimestamp(),
        createdBy: actor,
      });
    }

    const resolvedAt = Timestamp.now();
    const storeSnapshotData = {
      name: store.name,
      logoUrl: store.logoUrl || "",
      logoPublicId: store.logoPublicId || "",
      address: store.address || "",
      city: store.city || "",
      country: store.country || "",
      email: store.email || "",
      phone: store.phone || "",
      currency: store.currency || "PKR",
      brandColor: store.brandColor || "#2563EB",
      nameFont: store.nameFont || "sans",
    };

    if (action === "approve") {
      transaction.update(ref, { status: "approved", customerCode, locked: true, resolvedAt });
      if (store.activePendingOrderId === ref.id) {
        transaction.update(storeDocument, { activePendingOrderId: "", updatedAt: serverTimestamp() });
      }
      if (customerRef && nextOutstanding !== null) {
        transaction.update(customerRef, {
          outstandingBalance: nextOutstanding,
          updatedAt: serverTimestamp(),
        });
      }
      const orderSnapshotData = { ...order, customerCode, status: "approved", locked: true, resolvedAt };
      transaction.set(receiptRef, {
        receiptNo: order.receiptNo,
        orderId: ref.id,
        customerCode,
        status: "accepted",
        receiptStatus: "accepted",
        orderSnapshot: orderSnapshotData,
        storeSnapshot: storeSnapshotData,
        createdAt: serverTimestamp(),
        createdBy: actor,
      });
      addActivity(transaction, storeId, "order_approved", ref.id, order.receiptNo, actor);
      return {
        orderId: ref.id,
        receiptNo: order.receiptNo,
        buyerName: order.buyerName,
        customerCode,
        status: "approved",
        receiptStatus: "accepted",
        receiptRecord: {
          id: ref.id,
          receiptNo: order.receiptNo,
          orderId: ref.id,
          customerCode,
          status: "accepted",
          receiptStatus: "accepted",
          orderSnapshot: orderSnapshotData,
          storeSnapshot: storeSnapshotData,
        },
        lowStockAlerts,
      };
    }

    transaction.update(ref, { status: "cancelled", customerCode, locked: true, resolvedAt });
    if (store.activePendingOrderId === ref.id) {
      transaction.update(storeDocument, { activePendingOrderId: "", updatedAt: serverTimestamp() });
    }
    const rejectedOrderSnapshot = { ...order, customerCode, status: "cancelled", locked: true, resolvedAt };
    if (!receiptSnapshot.exists()) {
      transaction.set(receiptRef, {
        receiptNo: order.receiptNo,
        orderId: ref.id,
        customerCode,
        status: "rejected",
        receiptStatus: "rejected",
        orderSnapshot: rejectedOrderSnapshot,
        storeSnapshot: storeSnapshotData,
        createdAt: serverTimestamp(),
        createdBy: actor,
      });
    }
    addActivity(transaction, storeId, "order_cancelled", ref.id, order.receiptNo, actor);
    return {
      orderId: ref.id,
      receiptNo: order.receiptNo,
      buyerName: order.buyerName,
      customerCode,
      status: "cancelled",
      receiptStatus: "rejected",
      lowStockAlerts: [],
    };
  });

  if (result?.status === "approved") {
    await createNotification(storeId, {
      type: "order_accepted",
      category: "Order",
      title: "Order accepted",
      message: `${result.receiptNo} for ${result.buyerName} (${result.customerCode}) was accepted.`,
      relatedId: result.orderId,
      customerCode: result.customerCode,
    });
    for (const alert of result.lowStockAlerts || []) {
      await createNotification(storeId, {
        type: alert.available <= 0 ? "out_of_stock" : "low_stock",
        category: "Stock",
        title: alert.available <= 0 ? "Out of stock" : "Low stock alert",
        message: `${alert.name} has ${Math.max(0, alert.available)} available unit(s).`,
        relatedId: alert.productId,
      });
    }
  } else if (result?.status === "cancelled") {
    await createNotification(storeId, {
      type: "order_rejected",
      category: "Order",
      title: "Order rejected",
      message: `${result.receiptNo} for ${result.buyerName} (${result.customerCode}) was rejected.`,
      relatedId: result.orderId,
      customerCode: result.customerCode,
    });
  }
  return result;
}

export async function getOrder(storeId, orderId) {
  const snapshot = await getDoc(doc(db, "stores", storeId, "orders", orderId));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}
