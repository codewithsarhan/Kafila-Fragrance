import {
  collection, doc, limit, onSnapshot, orderBy, query, runTransaction,
  serverTimestamp, writeBatch,
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { formatCustomerCode } from "./format";

const ALLOWED_COLLECTIONS = new Set([
  "categories", "customers", "suppliers", "purchases", "payments", "expenses", "receipts", "inventoryMovements",
  "notifications", "activityLogs", "members",
]);
const storeCollection = (storeId, name) => {
  if (!ALLOWED_COLLECTIONS.has(name)) throw new Error("This business record type is not supported.");
  return collection(db, "stores", storeId, name);
};
const storeDocument = (storeId, name, recordId) => doc(db, "stores", storeId, name, recordId);
const productDocument = (storeId, productId) => doc(db, "stores", storeId, "products", productId);
const activityCollection = (storeId) => collection(db, "stores", storeId, "activityLogs");

function actor() {
  if (!auth.currentUser) throw new Error("Sign in again before saving business records.");
  return {
    uid: auth.currentUser.uid,
    name: auth.currentUser.displayName || auth.currentUser.email || "Business owner",
  };
}

function activityEntry(action, collectionName, recordId, recordLabel, createdBy) {
  return {
    action,
    collectionName,
    recordId,
    recordLabel: String(recordLabel || collectionName),
    createdAt: serverTimestamp(),
    createdBy,
  };
}

export function subscribeBusinessRecords(storeId, name, onRecords, onError) {
  const timestampField = ["activityLogs", "receipts", "inventoryMovements"].includes(name) ? "createdAt" : "updatedAt";
  return onSnapshot(query(storeCollection(storeId, name), orderBy(timestampField, "desc"), limit(100)), (snapshot) => {
    onRecords(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
  }, onError);
}

export async function createNotification(storeId, notification) {
  try {
    if (!storeId || !db || !auth?.currentUser) return;
    const currentActor = actor();
    const now = serverTimestamp();
    const ref = doc(storeCollection(storeId, "notifications"));
    const batch = writeBatch(db);
    batch.set(ref, {
      type: String(notification.type || "info"),
      category: String(notification.category || "General"),
      title: String(notification.title || "Store alert"),
      message: String(notification.message || ""),
      relatedId: String(notification.relatedId || ""),
      customerCode: String(notification.customerCode || ""),
      read: false,
      readAt: null,
      archived: false,
      createdAt: now,
      updatedAt: now,
      createdBy: currentActor,
      updatedBy: currentActor,
    });
    await batch.commit();
  } catch (issue) {
    console.warn("Notification could not be saved:", issue?.message || issue);
  }
}

export async function markAllNotificationsRead(storeId, notifications = []) {
  const unread = notifications.filter((item) => item?.id && !item.archived && !item.read && !item.id.startsWith("stock-") && !item.id.startsWith("order-"));
  if (!unread.length) return;
  const currentActor = actor();
  const now = serverTimestamp();
  const batch = writeBatch(db);
  unread.slice(0, 400).forEach((item) => {
    batch.update(storeDocument(storeId, "notifications", item.id), {
      read: true,
      readAt: now,
      updatedAt: now,
      updatedBy: currentActor,
    });
  });
  await batch.commit();
}

export async function saveBusinessRecord(storeId, name, record, recordId = "") {
  const currentActor = actor();
  const now = serverTimestamp();
  const ref = recordId ? storeDocument(storeId, name, recordId) : doc(storeCollection(storeId, name));
  const customerCode = name === "customers"
    ? (String(record.customerCode || "").trim() || formatCustomerCode(ref.id))
    : "";
  const batch = writeBatch(db);
  const payload = {
    ...record,
    ...(name === "customers" ? {
      customerCode,
      ...(!recordId ? { outstandingBalance: Number(record.outstandingBalance || 0) } : {}),
    } : {}),
    updatedAt: now,
    updatedBy: currentActor,
    ...(recordId ? {} : { archived: false, createdAt: now, createdBy: currentActor }),
  };
  batch.set(ref, payload, { merge: Boolean(recordId) });
  batch.set(doc(activityCollection(storeId)), activityEntry(
    recordId ? "record_updated" : "record_created",
    name,
    ref.id,
    record.name || record.businessName || record.description || name,
    currentActor,
  ));
  await batch.commit();
  if (name === "customers" && !recordId) {
    await createNotification(storeId, {
      type: "customer_created",
      category: "Customer",
      title: "New customer added",
      message: `${record.name || record.businessName || "Customer"} (${customerCode}) was added.`,
      relatedId: ref.id,
      customerCode,
    });
  }
  return { id: ref.id, ...(name === "customers" ? { customerCode } : {}) };
}

export async function archiveBusinessRecord(storeId, name, recordId) {
  const currentActor = actor();
  const now = serverTimestamp();
  const batch = writeBatch(db);
  batch.update(storeDocument(storeId, name, recordId), {
    archived: true,
    archivedAt: now,
    updatedAt: now,
    updatedBy: currentActor,
  });
  batch.set(doc(activityCollection(storeId)), activityEntry("record_archived", name, recordId, name, currentActor));
  await batch.commit();
}

export async function recordPurchase(storeId, purchase, actorRole = "") {
  const currentActor = actor();
  const quantity = Number(purchase.quantity);
  const unitCost = Number(purchase.unitCost);
  const paidAmount = Number(purchase.paidAmount || 0);
  const canRecordPaymentRoles = ["Owner", "Manager", "Accountant"];
  if (!purchase.productId) throw new Error("Choose a product for this purchase.");
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Purchase quantity must be a positive whole number.");
  if (!Number.isFinite(unitCost) || unitCost < 0) throw new Error("Enter a valid purchase cost.");
  const totalAmount = Math.round(unitCost * quantity * 100) / 100;
  if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalAmount) throw new Error("Enter a payment between zero and the purchase total.");
  if (paidAmount > 0 && actorRole && !canRecordPaymentRoles.includes(actorRole)) {
    throw new Error("Inventory Staff can record unpaid purchases only. Finance/Accountant must settle supplier payments.");
  }
  const purchaseRef = doc(storeCollection(storeId, "purchases"));
  const paymentRef = paidAmount > 0 ? doc(storeCollection(storeId, "payments")) : null;
  const movementRef = doc(collection(db, "stores", storeId, "inventoryMovements"));
  const activityRef = doc(activityCollection(storeId));
  return runTransaction(db, async (transaction) => {
    if (paidAmount > 0 && !actorRole) {
      const storeRef = doc(db, "stores", storeId);
      const storeSnapshot = await transaction.get(storeRef);
      if (!storeSnapshot.exists()) throw new Error("Business workspace not found.");
      if (storeSnapshot.data().ownerUid !== currentActor.uid) {
        const memberSnapshot = await transaction.get(storeDocument(storeId, "members", currentActor.uid));
        const memberRole = memberSnapshot.exists() && memberSnapshot.data().active ? memberSnapshot.data().role : "";
        if (!canRecordPaymentRoles.includes(memberRole)) {
          throw new Error("Inventory Staff can record unpaid purchases only. Finance/Accountant must settle supplier payments.");
        }
      }
    }
    const productRef = productDocument(storeId, purchase.productId);
    const productSnapshot = await transaction.get(productRef);
    if (!productSnapshot.exists()) throw new Error("This product no longer exists.");
    let supplierSnapshot = null;
    let supplierRef = null;
    if (purchase.supplierId) {
      supplierRef = storeDocument(storeId, "suppliers", purchase.supplierId);
      supplierSnapshot = await transaction.get(supplierRef);
      if (!supplierSnapshot.exists()) throw new Error("This supplier no longer exists.");
    }
    const product = productSnapshot.data();
    const now = serverTimestamp();
    const supplierBalance = Math.round((totalAmount - paidAmount) * 100) / 100;
    transaction.update(productRef, {
      stockQty: Number(product.stockQty || 0) + quantity,
      initialStockQty: Number(product.initialStockQty || 0) + quantity,
      purchasePrice: Number(product.stockQty || 0) > 0
        ? Math.round(((Number(product.stockQty || 0) * Number(product.purchasePrice || 0) + quantity * unitCost) / (Number(product.stockQty || 0) + quantity)) * 100) / 100
        : unitCost,
      updatedAt: now,
    });
    if (supplierRef) {
      transaction.update(supplierRef, {
        outstandingBalance: Math.round((Number(supplierSnapshot.data().outstandingBalance || 0) + supplierBalance) * 100) / 100,
        updatedAt: now,
      });
    }
    transaction.set(purchaseRef, {
      ...purchase,
      quantity,
      unitCost,
      totalAmount,
      paidAmount,
      remainingAmount: supplierBalance,
      productName: product.name,
      status: supplierBalance === 0 ? "paid" : paidAmount > 0 ? "partially_paid" : "unpaid",
      archived: false,
      createdAt: now,
      updatedAt: now,
      createdBy: currentActor,
      updatedBy: currentActor,
    });
    if (paymentRef) transaction.set(paymentRef, {
      direction: "supplier",
      supplierId: purchase.supplierId || "",
      supplierName: purchase.supplierName || "",
      amount: paidAmount,
      method: purchase.paymentMethod || "Cash",
      date: purchase.date || "",
      relatedPurchaseId: purchaseRef.id,
      createdAt: now,
      updatedAt: now,
      createdBy: currentActor,
      updatedBy: currentActor,
    });
    transaction.set(movementRef, {
      productId: purchase.productId,
      productName: product.name,
      quantity,
      movementType: "purchase",
      direction: "in",
      reason: purchase.notes || "Stock received from supplier",
      relatedPurchaseId: purchaseRef.id,
      createdAt: now,
      createdBy: currentActor,
    });
    transaction.set(activityRef, activityEntry("purchase_recorded", "purchases", purchaseRef.id, product.name, currentActor));
  });
}

export async function recordStockAdjustment(storeId, productId, quantityChange, reason, movementType = "adjustment") {
  const currentActor = actor();
  const amount = Number(quantityChange);
  if (!Number.isInteger(amount) || amount === 0) throw new Error("Enter a non-zero whole-number stock adjustment.");
  if (!reason.trim()) throw new Error("Enter a reason for this stock movement.");
  const movementRef = doc(collection(db, "stores", storeId, "inventoryMovements"));
  const activityRef = doc(activityCollection(storeId));
  return runTransaction(db, async (transaction) => {
    const ref = productDocument(storeId, productId);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("This product no longer exists.");
    const product = snapshot.data();
    const stockQty = Number(product.stockQty || 0) + amount;
    if (stockQty < Number(product.reservedQty || 0)) throw new Error("This adjustment would reduce stock below the amount reserved for pending orders.");
    transaction.update(ref, {
      stockQty,
      ...(amount > 0 ? { initialStockQty: Number(product.initialStockQty || 0) + amount } : {}),
      updatedAt: serverTimestamp(),
    });
    transaction.set(movementRef, {
      productId,
      productName: product.name,
      quantity: Math.abs(amount),
      movementType,
      direction: amount > 0 ? "in" : "out",
      reason: reason.trim(),
      createdAt: serverTimestamp(),
      createdBy: currentActor,
    });
    transaction.set(activityRef, activityEntry("stock_adjusted", "inventoryMovements", movementRef.id, product.name, currentActor));
    return {
      productId,
      productName: product.name,
      available: stockQty - Number(product.reservedQty || 0),
    };
  }).then(async (summary) => {
    if (summary && summary.available <= 5) {
      await createNotification(storeId, {
        type: summary.available <= 0 ? "out_of_stock" : "low_stock",
        category: "Stock",
        title: summary.available <= 0 ? "Out of stock" : "Low stock alert",
        message: `${summary.productName} has ${Math.max(0, summary.available)} available unit(s).`,
        relatedId: summary.productId,
      });
    }
    return summary;
  });
}

export async function recordBusinessPayment(storeId, payment) {
  const currentActor = actor();
  const amount = Number(payment.amount);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Payment amount must be greater than zero.");
  const paymentRef = doc(storeCollection(storeId, "payments"));
  const activityRef = doc(activityCollection(storeId));
  return runTransaction(db, async (transaction) => {
    let account;
    let accountRef;
    let linkedPurchaseRef = null;
    let linkedPurchase = null;
    let linkedOrderRef = null;
    let linkedOrder = null;
    const isSupplierPayment = payment.direction === "supplier";
    const accountId = isSupplierPayment ? payment.supplierId : payment.customerId;
    const collectionName = isSupplierPayment ? "suppliers" : "customers";
    if (accountId) {
      accountRef = storeDocument(storeId, collectionName, accountId);
      const accountSnapshot = await transaction.get(accountRef);
      if (!accountSnapshot.exists()) throw new Error("This business account no longer exists.");
      account = accountSnapshot.data();
      const balance = Number(account.outstandingBalance || 0);
      if (amount > balance) throw new Error("Payment cannot exceed the account's outstanding balance.");
    }
    if (payment.relatedPurchaseId) {
      linkedPurchaseRef = storeDocument(storeId, "purchases", payment.relatedPurchaseId);
      const purchaseSnapshot = await transaction.get(linkedPurchaseRef);
      if (!purchaseSnapshot.exists()) throw new Error("The linked purchase record no longer exists.");
      linkedPurchase = purchaseSnapshot.data();
    }
    if (payment.relatedOrderId) {
      linkedOrderRef = doc(db, "stores", storeId, "orders", payment.relatedOrderId);
      const orderSnapshot = await transaction.get(linkedOrderRef);
      if (!orderSnapshot.exists()) throw new Error("The linked order record no longer exists.");
      linkedOrder = orderSnapshot.data();
    }
    const now = serverTimestamp();
    if (accountRef) {
      transaction.update(accountRef, {
        outstandingBalance: Math.max(0, Math.round((Number(account.outstandingBalance || 0) - amount) * 100) / 100),
        updatedAt: now,
      });
    }
    if (linkedPurchaseRef && linkedPurchase) {
      const total = Math.max(0, Number(linkedPurchase.totalAmount || 0));
      const nextPaid = Math.min(total, Math.max(0, Math.round((Number(linkedPurchase.paidAmount || 0) + amount) * 100) / 100));
      const nextRemaining = Math.max(0, Math.round((total - nextPaid) * 100) / 100);
      transaction.update(linkedPurchaseRef, {
        paidAmount: nextPaid,
        remainingAmount: nextRemaining,
        status: nextRemaining === 0 ? "paid" : nextPaid > 0 ? "partially_paid" : "unpaid",
        updatedAt: now,
        updatedBy: currentActor,
      });
    }
    if (linkedOrderRef && linkedOrder) {
      const total = Math.max(0, Number(linkedOrder.totalAmount || 0));
      const nextPaid = Math.min(total, Math.max(0, Math.round((Number(linkedOrder.paidAmount || 0) + amount) * 100) / 100));
      const nextRemaining = Math.max(0, Math.round((total - nextPaid) * 100) / 100);
      transaction.update(linkedOrderRef, {
        paidAmount: nextPaid,
        remainingBalance: nextRemaining,
        paymentStatus: nextRemaining === 0 ? "Paid" : nextPaid > 0 ? "Partially Paid" : "Unpaid",
      });
    }
    transaction.set(paymentRef, {
      ...payment,
      amount: Math.round(amount * 100) / 100,
      createdAt: now,
      updatedAt: now,
      createdBy: currentActor,
      updatedBy: currentActor,
    });
    transaction.set(activityRef, activityEntry("payment_recorded", "payments", paymentRef.id, payment.customerName || payment.supplierName || "Business payment", currentActor));
    return {
      paymentId: paymentRef.id,
      label: payment.customerName || payment.supplierName || "Business account",
      isSupplierPayment,
      amount: Math.round(amount * 100) / 100,
    };
  }).then(async (summary) => {
    if (summary) {
      await createNotification(storeId, {
        type: "payment_recorded",
        category: "Payment",
        title: summary.isSupplierPayment ? "Supplier payment recorded" : "Customer payment recorded",
        message: `${summary.label}: ${summary.amount.toFixed(2)} recorded.`,
        relatedId: summary.paymentId,
      });
    }
    return summary;
  });
}

export async function grantStoreMembership(storeId, member) {
  const currentActor = actor();
  const uid = String(member.uid || "").trim();
  const allowedRoles = ["Manager", "Sales Staff", "Inventory Staff", "Accountant"];
  if (!uid) throw new Error("Enter the staff member's Firebase account UID.");
  if (!allowedRoles.includes(member.role)) throw new Error("Choose an allowed staff role.");
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.set(storeDocument(storeId, "members", uid), {
    uid,
    email: String(member.email || "").trim().toLowerCase(),
    displayName: String(member.displayName || "").trim(),
    role: member.role,
    active: true,
    createdAt: now,
    updatedAt: now,
    addedBy: currentActor,
  });
  batch.set(doc(db, "users", uid, "storeMemberships", storeId), {
    storeId, role: member.role, active: true, updatedAt: now,
  });
  batch.set(doc(activityCollection(storeId)), activityEntry("staff_access_granted", "members", uid, member.email || uid, currentActor));
  await batch.commit();
}

export async function deactivateStoreMembership(storeId, memberId) {
  const currentActor = actor();
  if (memberId === currentActor.uid) throw new Error("The current business owner cannot deactivate their own access.");
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.update(storeDocument(storeId, "members", memberId), { active: false, updatedAt: now, updatedBy: currentActor });
  batch.update(doc(db, "users", memberId, "storeMemberships", storeId), { active: false, updatedAt: now });
  batch.set(doc(activityCollection(storeId)), activityEntry("staff_access_deactivated", "members", memberId, memberId, currentActor));
  await batch.commit();
}

export async function setNotificationRead(storeId, notificationId, read) {
  const currentActor = actor();
  const batch = writeBatch(db);
  const now = serverTimestamp();
  batch.update(storeDocument(storeId, "notifications", notificationId), {
    read: Boolean(read),
    readAt: read ? now : null,
    updatedAt: now,
    updatedBy: currentActor,
  });
  batch.set(doc(activityCollection(storeId)), activityEntry(
    read ? "notification_read" : "notification_unread",
    "notifications",
    notificationId,
    "Business notification",
    currentActor,
  ));
  await batch.commit();
}
