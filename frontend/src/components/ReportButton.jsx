import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useState } from "react";
import { db } from "../config/firebase";
import { useAuth } from "../context/AuthContext";
import { useAction } from "../hooks/useAction";
import { Button, Field, Modal, Textarea } from "./ui";

export function ReportButton({ targetType, targetId, targetName }) {
  const { profile, emailVerified } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [run, busy] = useAction();
  if (!profile || !emailVerified) return null;
  const submit = async (e) => {
    e.preventDefault();
    const ok = await run(() => addDoc(collection(db, "reports"), {
      reporterId: profile.uid, reporterName: profile.displayName, targetType, targetId, targetName, reason: reason.trim(), status: "open", createdAt: serverTimestamp(),
    }), "Thanks. An admin will look at this.");
    if (ok) { setOpen(false); setReason(""); }
  };
  return (
    <>
      <Button variant="ghost" small onClick={() => setOpen(true)}>🚩 Report</Button>
      {open && (
        <Modal title={`Report ${targetName}`} onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="space-y-4">
            <Field label="What is wrong?"><Textarea required minLength={5} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
            <Button type="submit" busy={busy}>Send report</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
