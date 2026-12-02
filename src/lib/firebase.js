import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import app, { databaseId } from "./firebaseApp";

export const ADMIN_UID = import.meta.env.VITE_ADMIN_UID || "";

export const auth    = getAuth(app);
export const db      = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
export const storage = getStorage(app);

if (databaseId) {
  console.info(`📦 Connected to Firestore named database: "${databaseId}"`);
}

export default app;
