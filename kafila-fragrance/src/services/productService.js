import { doc, getDoc, onSnapshot, query, collection, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { defaultStoreId } from "../config/env";
import { getProductImageUrl } from "../utils/productImage";

function normalizeProduct(entry) {
  const data = entry.data() || {};
  const availableQty = Math.max(0, Number(data.stockQty || 0) - Number(data.reservedQty || 0));
  const archived = data.archived === true || data.status === "archived" || data.status === "inactive";
  return {
    id: entry.id,
    name: data.name || "",
    description: data.description || "",
    sku: data.sku || "",
    brand: data.brand || "",
    category: data.category || "",
    variant: data.variant || "",
    sizeMl: Number(data.sizeMl || 0),
    price: Number(data.unitPrice || 0),
    availableQty,
    inStock: availableQty > 0,
    imageUrl: getProductImageUrl({ ...data, name: data.name }),
    imageFit: data.imageFit || "cover",
    zoom: Number(data.zoom || 1),
    posX: Number(data.posX ?? 50),
    posY: Number(data.posY ?? 50),
    createdAt: data.createdAt,
    status: data.status || "active",
    archived,
    _raw: data,
  };
}

function storeProductsCollection(storeId) {
  return collection(db, "stores", storeId || defaultStoreId, "products");
}

export function subscribeStoreProducts(storeId, callback, onError = console.error) {
  const resolvedStoreId = storeId || defaultStoreId;
  const productsQuery = query(storeProductsCollection(resolvedStoreId));
  return onSnapshot(productsQuery, (snapshot) => {
    const products = snapshot.docs
      .map(normalizeProduct)
      .filter((product) => !product.archived);
    callback(products);
  }, onError);
}

export function subscribeProducts(callback, onError = console.error) {
  return subscribeStoreProducts(defaultStoreId, callback, onError);
}

export async function getStoreProductById(productId, storeId) {
  const resolvedStoreId = storeId || defaultStoreId;
  const snapshot = await getDoc(doc(db, "stores", resolvedStoreId, "products", productId));
  if (!snapshot.exists()) return null;
  const product = normalizeProduct(snapshot);
  if (product.archived) return null;
  return product;
}
