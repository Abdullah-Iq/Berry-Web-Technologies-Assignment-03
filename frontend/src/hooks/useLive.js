import { onSnapshot } from "firebase/firestore";
import { useEffect, useState } from "react";

/**
 * Subscribes to a Firestore query or document with onSnapshot() and unsubscribes
 * when the component closes or a dependency changes. makeRef may return null to wait.
 */
export function useLive(makeRef, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    setState({ data: null, loading: true, error: null });
    const ref = makeRef();
    if (!ref) return undefined;
    return onSnapshot(
      ref,
      (snap) => {
        const read = (d) => ({ ...d.data({ serverTimestamps: "estimate" }), id: d.id });
        const data = snap.docs ? snap.docs.map(read) : snap.exists() ? read(snap) : null;
        setState({ data, loading: false, error: null });
      },
      (error) => {
        console.error("Live update failed:", error);
        setState({ data: null, loading: false, error });
      },
    );
    // The caller lists what makeRef depends on.
  }, deps);
  return state;
}
