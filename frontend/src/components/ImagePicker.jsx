import { lazy, Suspense, useState } from "react";
import { checkFile, uploadFile } from "../config/api";
import { useToast } from "../context/ToastContext";
import { useAction } from "../hooks/useAction";
import { Modal, Spinner } from "./ui";

const PhotoEditor = lazy(() => import("./canvas/PhotoEditor"));

/** Choose an image, edit it on the canvas, then upload it. onUploaded receives { id, url }. */
export function ImagePicker({ purpose, url, onUploaded, label = "Choose image" }) {
  const [file, setFile] = useState(null);
  const [run, busy] = useAction();
  const toast = useToast();
  const choose = (e) => {
    const [next] = e.target.files;
    e.target.value = "";
    if (!next) return;
    const problem = checkFile(next);
    if (problem) toast(problem, "error");
    else setFile(next);
  };
  const save = async (edited) => {
    if (await run(async () => onUploaded(await uploadFile(edited, purpose)), "Image uploaded.")) setFile(null);
  };
  return (
    <div className="flex items-center gap-4">
      {url && <img src={url} alt="Current" className="h-20 w-20 rounded-xl object-cover" />}
      <label className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold hover:bg-slate-100 focus-within:ring-2 focus-within:ring-rose-300">
        {label}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={choose} />
      </label>
      {file && (
        <Modal wide title="Edit your photo" onClose={() => setFile(null)}>
          <Suspense fallback={<Spinner />}><PhotoEditor file={file} onSave={save} busy={busy} /></Suspense>
        </Modal>
      )}
    </div>
  );
}
