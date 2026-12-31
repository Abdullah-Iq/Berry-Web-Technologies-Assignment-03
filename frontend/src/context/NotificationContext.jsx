import { collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { createContext, useContext, useEffect, useRef } from "react";
import { db } from "../config/firebase";
import { useLive } from "../hooks/useLive";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const NotificationContext = createContext({ items: [], unread: 0, conversations: [] });
export const useNotifications = () => useContext(NotificationContext);

export function NotificationProvider({ children }) {
  const { profile } = useAuth();
  const toast = useToast();
  const uid = profile?.uid;
  const { data } = useLive(
    () => uid && query(collection(db, "notifications"), where("userId", "==", uid), orderBy("createdAt", "desc"), limit(30)), [uid],
  );
  const items = data || [];
  const chats = useLive(
    () => uid && query(collection(db, "conversations"), where("participants", "array-contains", uid), orderBy("lastMessageAt", "desc"), limit(50)), [uid],
  );

  // This device has received the message, so tell the sender it was delivered.
  useEffect(() => {
    for (const c of chats.data || []) {
      const received = c.lastMessage && c.lastMessage.senderId !== uid;
      if (received && (c.deliveredAt[uid]?.toMillis() || 0) < c.lastMessageAt.toMillis()) {
        updateDoc(doc(db, "conversations", c.id), { [`deliveredAt.${uid}`]: serverTimestamp() }).catch(console.error);
      }
    }
  }, [chats.data, uid]);

  // Pop up only what arrives after the page opened.
  const newest = useRef(null);
  useEffect(() => { newest.current = null; }, [uid]);
  useEffect(() => {
    if (!data) return;
    const latest = data[0]?.createdAt?.toMillis() || 0;
    if (newest.current !== null && latest > newest.current && !data[0].read && !window.location.pathname.startsWith(data[0].link)) {
      toast(data[0].title);
    }
    newest.current = Math.max(latest, newest.current || 0);
  }, [data, toast]);

  const value = {
    items,
    conversations: chats.data || [],
    conversationsLoading: chats.loading,
    unread: items.filter((n) => !n.read).length,
    markRead: (id) => updateDoc(doc(db, "notifications", id), { read: true }),
    remove: (id) => deleteDoc(doc(db, "notifications", id)),
    markAllRead() {
      const batch = writeBatch(db);
      items.filter((n) => !n.read).forEach((n) => batch.update(doc(db, "notifications", n.id), { read: true }));
      return batch.commit();
    },
  };
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
