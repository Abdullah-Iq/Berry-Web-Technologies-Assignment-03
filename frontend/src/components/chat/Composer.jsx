import { lazy, Suspense, useState } from "react";
import { checkFile, uploadFile } from "../../config/api";
import { useToast } from "../../context/ToastContext";
import { useAction } from "../../hooks/useAction";
import { Button } from "../ui";

const EmojiPicker = lazy(() => import("emoji-picker-react"));

export function Composer({ conversationId, onSend }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState([]);
  const [emoji, setEmoji] = useState(false);
  const [run, busy] = useAction();
  const toast = useToast();
  const attach = (e) => {
    const chosen = [...e.target.files];
    e.target.value = "";
    const problem = chosen.map((f) => checkFile(f, true)).find(Boolean) || (files.length + chosen.length > 5 && "You can send up to 5 files at once.");
    if (problem) toast(problem, "error");
    else setFiles([...files, ...chosen]);
  };
  const submit = async (e) => {
    e?.preventDefault();
    if (busy || (!text.trim() && !files.length)) return;
    const ok = await run(async () => {
      const uploaded = await Promise.all(files.map((f) => uploadFile(f, "chat", conversationId)));
      await onSend(text.trim(), uploaded.map(({ id, name, mime, size, isImage }) => ({ id, name, mime, size, isImage })));
    });
    if (ok) { setText(""); setFiles([]); setEmoji(false); }
  };
  return (
    <form onSubmit={submit} className="border-t border-slate-200 p-3">
      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">{files.map((f, i) => (
          <li key={i} className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1 text-xs">{f.name}<button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button></li>))}
        </ul>
      )}
      {emoji && <div className="mb-2"><Suspense fallback={<p className="p-4 text-sm">Loading emoji…</p>}><EmojiPicker width="100%" height={320} lazyLoadEmojis emojiStyle="native" onEmojiClick={(e) => setText((t) => t + e.emoji)} /></Suspense></div>}
      <div className="flex items-end gap-1.5">
        <Button variant="ghost" className="!px-2.5" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji(!emoji)}>😊</Button>
        <label className="cursor-pointer rounded-xl px-2.5 py-2.5 text-sm hover:bg-slate-100 focus-within:ring-2 focus-within:ring-rose-300">📎<input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" className="sr-only" aria-label="Attach files" onChange={attach} /></label>
        <textarea aria-label="Message" rows={1} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message" className="field !mt-0 max-h-32 min-w-0 flex-1 resize-none"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }} />
        <Button type="submit" busy={busy} disabled={!text.trim() && !files.length}>Send</Button>
      </div>
    </form>
  );
}
