import { collection, doc, increment, limit, orderBy, query, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../config/api";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useCall } from "../../context/CallContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";
import { formatDateTime } from "../../utils/format";
import { ReportButton } from "../ReportButton";
import { Avatar, Button, Spinner } from "../ui";
import { Attachment } from "./Attachment";
import { Composer } from "./Composer";

const PAGE = 30;
const millis = (t) => t?.toMillis?.() || 0;

export function Thread({ conversation }) {
  const { uid } = useAuth().profile;
  const { start, inCall } = useCall();
  const [count, setCount] = useState(PAGE);
  const [search, setSearch] = useState(null); // null = closed
  const [editing, setEditing] = useState(null);
  const [run, busy] = useAction();
  const bottom = useRef(null);
  const { id } = conversation;
  const otherId = conversation.participants.find((p) => p !== uid);
  const other = conversation.info[otherId];
  const ref = doc(db, "conversations", id);
  // Firestore has no text search, so searching loads up to 500 recent messages and filters them here.
  const size = search === null ? count : 500;
  const { data, loading, error } = useLive(() => query(collection(db, "conversations", id, "messages"), orderBy("createdAt", "desc"), limit(size)), [id, size]);
  // Keep the old list on screen while a bigger page loads.
  const last = useRef([]);
  if (data) last.current = data;
  const messages = [...last.current].reverse();
  const shown = search ? messages.filter((m) => !m.deleted && `${m.text} ${m.attachments.map((a) => a.name).join(" ")}`.toLowerCase().includes(search.toLowerCase())) : messages;
  const newestId = messages.at(-1)?.id;

  useEffect(() => { if (!search) bottom.current?.scrollIntoView({ block: "nearest" }); }, [newestId, search]);

  // Mark as read only while the person is really looking at this chat.
  const unread = conversation.unread[uid];
  useEffect(() => {
    const read = () => {
      if (unread > 0 && document.visibilityState === "visible") {
        updateDoc(ref, { [`unread.${uid}`]: 0, [`lastReadAt.${uid}`]: serverTimestamp() }).catch(console.error);
      }
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [unread, id, uid]);

  const send = async (text, attachments) => {
    const message = doc(collection(ref, "messages"));
    const batch = writeBatch(db);
    batch.set(message, { senderId: uid, text, attachments, createdAt: serverTimestamp(), editedAt: null, deleted: false });
    batch.update(ref, {
      lastMessage: { id: message.id, senderId: uid, text: text || `📎 ${attachments[0].name}` }, lastMessageAt: serverTimestamp(),
      [`unread.${otherId}`]: increment(1), [`unread.${uid}`]: 0,
    });
    await batch.commit();
    api.post(`/conversations/${id}/notify`).catch(console.error); // the message itself is already sent
  };
  const change = async (m, fields, preview) => {
    const batch = writeBatch(db);
    batch.update(doc(ref, "messages", m.id), fields);
    if (conversation.lastMessage?.id === m.id) batch.update(ref, { lastMessage: { id: m.id, senderId: uid, text: preview } });
    await batch.commit();
  };
  const saveEdit = async (e) => {
    e.preventDefault();
    const text = editing.text.trim();
    if (text && (await run(() => change(editing.message, { text, editedAt: serverTimestamp() }, text)))) setEditing(null);
  };
  const receipt = (m) => {
    const at = millis(m.createdAt);
    if (millis(conversation.lastReadAt[otherId]) >= at) return "Read";
    return millis(conversation.deliveredAt[otherId]) >= at ? "Delivered" : "Sent";
  };

  return (
    <section aria-label={`Chat with ${other.name}`} className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
        <Link to="/app/messages" className="px-1 font-bold md:hidden" aria-label="All chats">←</Link>
        <Avatar name={other.name} src={other.photoURL} /><h2 className="min-w-0 flex-1 truncate font-bold">{other.name}</h2>
        <Button variant="ghost" small aria-label="Search messages" onClick={() => setSearch(search === null ? "" : null)}>🔎</Button>
        <Button variant="ghost" small aria-label="Voice call" disabled={inCall} onClick={() => start(conversation, "audio")}>📞</Button>
        <Button variant="ghost" small aria-label="Video call" disabled={inCall} onClick={() => start(conversation, "video")}>🎥</Button>
        <ReportButton targetType="user" targetId={otherId} targetName={other.name} />
      </header>
      {search !== null && (
        <div className="flex items-center gap-3 border-b border-slate-200 p-3">
          <input autoFocus type="search" aria-label="Search in this chat" placeholder="Search in this chat" value={search} onChange={(e) => setSearch(e.target.value)} className="field !mt-0" />
          {search && <span className="shrink-0 text-xs text-slate-500">{shown.length} found</span>}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4">
        {error && <p role="alert" className="text-center text-sm">Messages could not be loaded. Please refresh.</p>}
        {loading && !messages.length && <Spinner />}
        {search === null && messages.length >= count && <div className="mb-4 text-center"><Button variant="outline" small onClick={() => setCount(count + PAGE)}>Load older messages</Button></div>}
        {!loading && !shown.length && !error && <p className="py-10 text-center text-sm text-slate-500">{search ? "No messages match." : `Say hello to ${other.name}.`}</p>}
        <ol className="space-y-3">
          {shown.map((m) => {
            const mine = m.senderId === uid;
            return (
              <li key={m.id} className={`group flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${mine ? "bg-rose-700 text-white" : "border border-slate-200 bg-white"}`}>
                  {m.deleted ? <p className="italic opacity-80">This message was deleted</p> : editing?.message.id === m.id ? (
                    <form onSubmit={saveEdit} className="flex gap-2"><input autoFocus aria-label="Edit message" maxLength={4000} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} className="rounded-lg bg-white px-2 py-1 text-slate-900" /><button type="submit" disabled={busy} className="font-bold">Save</button><button type="button" onClick={() => setEditing(null)}>Cancel</button></form>
                  ) : (
                    <><p className="whitespace-pre-wrap break-words leading-6">{m.text}</p>{m.attachments.map((a) => <Attachment key={a.id} file={a} />)}</>
                  )}
                </div>
                <p className="mt-1 flex gap-2 text-xs text-slate-500">
                  <span>{formatDateTime(m.createdAt)}{m.editedAt && !m.deleted && ", edited"}{mine && `, ${receipt(m)}`}</span>
                  {mine && !m.deleted && <span className="flex gap-2 md:opacity-0 md:focus-within:opacity-100 md:group-hover:opacity-100">
                    {m.text && <button type="button" className="font-semibold" onClick={() => setEditing({ message: m, text: m.text })}>Edit</button>}
                    <button type="button" className="font-semibold" onClick={() => window.confirm("Delete this message for both of you?") && run(() => change(m, { text: "", attachments: [], deleted: true }, "Message deleted"))}>Delete</button></span>}
                </p>
              </li>
            );
          })}
        </ol>
        <div ref={bottom} />
      </div>
      <Composer key={id} conversationId={id} onSend={send} />
    </section>
  );
}
