import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth } from "../lib/firebase";
import { ensureUserProfile } from "../lib/storefrontData";
import { isAdminUser } from "../config/env";

function requireAuth() {
  if (!auth) throw new Error("Firebase Auth is not configured.");
  return auth;
}

export function observeAuth(callback) {
  return onAuthStateChanged(requireAuth(), callback);
}

export async function signInUser(email, password) {
  return signInWithEmailAndPassword(requireAuth(), email.trim().toLowerCase(), password);
}

export async function signUpCustomer(name, email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const credential = await createUserWithEmailAndPassword(requireAuth(), normalizedEmail, password);
  await updateProfile(credential.user, { displayName: name.trim() });
  try {
    await ensureUserProfile(credential.user, { name: name.trim(), email: normalizedEmail });
  } catch {
    // Profile will be re-created on next checkout/account open if needed
  }
  return credential.user;
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  const credential = await signInWithPopup(requireAuth(), provider);
  if (!isAdminUser(credential.user)) {
    try {
      await ensureUserProfile(credential.user);
    } catch {
      // Non-blocking profile sync
    }
  }
  return credential.user;
}

export function signOutUser() {
  return signOut(requireAuth());
}
