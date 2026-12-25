import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const env = import.meta.env;
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "kafila-fragrance.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "kafila-fragrance",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "kafila-fragrance.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "597776342065",
  appId: env.VITE_FIREBASE_APP_ID || "1:597776342065:web:204505d202315dad4b4910",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-2LT12M6HE8",
};

export const hasFirebaseConfig = Boolean(firebaseConfig.apiKey);
export const firebaseApp = hasFirebaseConfig
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;
export const auth = firebaseApp ? getAuth(firebaseApp) : null;
export const db = firebaseApp ? getFirestore(firebaseApp) : null;
