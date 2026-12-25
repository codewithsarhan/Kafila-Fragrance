import { doc, getFirestore, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { app } from "./firebase";

export const db = app ? getFirestore(app) : null;

export function getDatabase() {
  if (!db) {
    throw new Error("Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  }
  return db;
}

export function saveCustomerProfile(uid, { name, email }) {
  return setDoc(doc(getDatabase(), "users", uid), {
    name,
    email,
    role: "customer",
    phone: "",
    city: "",
    address: "",
    createdAt: serverTimestamp(),
  });
}

export async function getCustomerProfile(uid) {
  const profile = await getDoc(doc(getDatabase(), "users", uid));
  return profile.exists() ? profile.data() : null;
}

export async function updateCustomerProfile(uid, profile, email) {
  const reference = doc(getDatabase(), "users", uid);
  const data = {
    name: profile.name.trim(),
    phone: profile.phone.trim(),
    city: profile.city.trim(),
    address: profile.address.trim(),
    updatedAt: serverTimestamp(),
  };
  const existing = await getDoc(reference);
  if (existing.exists()) return updateDoc(reference, data);
  return setDoc(reference, {
    ...data,
    email,
    role: "customer",
    createdAt: serverTimestamp(),
  });
}