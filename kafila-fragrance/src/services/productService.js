import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getDatabase } from "../firebase/firestore";

export function subscribeProducts(callback, onError = console.error) {
  const productsQuery = query(collection(getDatabase(), "products"), orderBy("createdAt", "desc"));
  return onSnapshot(productsQuery, (snapshot) => {
    callback(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
  }, onError);
}

export function saveProduct(product, id) {
  const database = getDatabase();
  const productData = { ...product };
  delete productData.id;
  const payload = {
    ...productData,
    price: Number(productData.price),
    discountType: productData.discountType || "none",
    discountValue: Number(productData.discountValue) || 0,
    taxPercent: productData.taxPercent === "" || productData.taxPercent == null ? null : Number(productData.taxPercent),
    active: productData.active !== false,
    updatedAt: serverTimestamp(),
  };
  if (id) return updateDoc(doc(database, "products", id), payload);
  return addDoc(collection(database, "products"), {
    ...payload,
    createdAt: serverTimestamp(),
  });
}

export function deleteProduct(id) {
  return deleteDoc(doc(getDatabase(), "products", id));
}