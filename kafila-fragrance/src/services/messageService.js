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

export function sendMessage(message) {
  if (!message.senderUid) throw new Error("You must be signed in as a customer to send a message.");
  return addDoc(collection(getDatabase(), "messages"), {
    ...message,
    read: false,
    createdAt: serverTimestamp(),
  });
}

export function subscribeMessages(callback, onError = console.error) {
  return onSnapshot(
    query(collection(getDatabase(), "messages"), orderBy("createdAt", "desc")),
    (snapshot) => callback(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))),
    onError,
  );
}

export function setMessageRead(id, read) {
  return updateDoc(doc(getDatabase(), "messages", id), { read });
}

export function deleteMessage(id) {
  return deleteDoc(doc(getDatabase(), "messages", id));
}