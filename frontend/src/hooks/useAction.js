import { useState } from "react";
import { useToast } from "../context/ToastContext";
import { errorText } from "../utils/format";

/** Runs async work with a busy flag and shows any error. Resolves to true on success. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const run = async (work, success) => {
    setBusy(true);
    try {
      await work();
      if (success) toast(success);
      return true;
    } catch (error) {
      toast(errorText(error), "error");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}
