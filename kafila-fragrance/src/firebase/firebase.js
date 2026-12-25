import { getApp, getApps, initializeApp } from "firebase/app";
import { firebaseConfig, hasFirebaseConfig } from "../config/env";

export const app = hasFirebaseConfig
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;