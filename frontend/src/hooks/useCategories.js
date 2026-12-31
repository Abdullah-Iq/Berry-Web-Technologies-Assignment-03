import { collection, orderBy, query } from "firebase/firestore";
import { db } from "../config/firebase";
import { useLive } from "./useLive";

export function useCategories() {
  const { data } = useLive(() => query(collection(db, "categories"), orderBy("name")), []);
  const categories = data || [];
  return { categories, options: categories.map((c) => ({ value: c.id, label: `${c.icon} ${c.name}` })) };
}
