import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { saveCustomerProfile } from "./firestore";
import { brand } from "../config/brand";
import { app } from "./firebase";

export const auth = app ? getAuth(app) : null;

function requireAuth() {
  if (!auth) {
    throw new Error("Firebase is not configured. Add the required VITE_FIREBASE_* values.");
  }
  return auth;
}

export function observeAuth(callback) {
  return onAuthStateChanged(requireAuth(), callback);
}

export function signInUser(email, password) {
  return signInWithEmailAndPassword(requireAuth(), email.trim().toLowerCase(), password);
}

export async function signUpCustomer(name, email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === brand.email.toLowerCase()) {
    throw new Error("This email is reserved for the Kafila administrator. Please sign in.");
  }

  const credential = await createUserWithEmailAndPassword(requireAuth(), normalizedEmail, password);
  try {
    await updateProfile(credential.user, { displayName: name.trim() });
    await saveCustomerProfile(credential.user.uid, {
      name: name.trim(),
      email: normalizedEmail,
    });
  } catch (profileError) {
    await signOut(requireAuth());
    throw new Error(`Your account was created, but its customer profile could not be saved. ${profileError.message}`, { cause: profileError });
  }
  return credential.user;
}

export function signOutUser() {
  return signOut(requireAuth());
}