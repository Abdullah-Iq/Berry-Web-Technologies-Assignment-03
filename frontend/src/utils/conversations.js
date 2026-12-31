import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../config/firebase";

/** Opens the one chat two people share, creating it the first time. The id is both uids, sorted. */
export async function openConversation(me, other) {
  const participants = [me.uid, other.uid].sort();
  const id = participants.join("_");
  const ref = doc(db, "conversations", id);
  if (!(await getDoc(ref)).exists()) {
    await setDoc(ref, {
      participants,
      info: { [me.uid]: { name: me.displayName, photoURL: me.photoURL }, [other.uid]: { name: other.name, photoURL: other.photoURL || "" } },
      unread: { [me.uid]: 0, [other.uid]: 0 },
      lastReadAt: {}, deliveredAt: {},
      lastMessage: null, lastMessageAt: serverTimestamp(), createdAt: serverTimestamp(),
    });
  }
  return id;
}
