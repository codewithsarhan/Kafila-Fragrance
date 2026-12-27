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

export const cloudinaryConfig = {
  cloudName: env.VITE_CLOUDINARY_CLOUD_NAME,
};

export const adminUid = env.VITE_ADMIN_UID;
export const isAdminUser = (user) => Boolean(user && adminUid && user.uid === adminUid);
export const defaultStoreId = env.VITE_DEFAULT_STORE_ID || "TSMV87WlLchooVkZlR9N";
export const hasFirebaseConfig = Boolean(firebaseConfig.apiKey);
