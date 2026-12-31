import { useState } from "react";
import { NavLink, useParams } from "react-router-dom";
import { Thread } from "../../components/chat/Thread";
import { Avatar, Empty, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/NotificationContext";
import { formatDateTime } from "../../utils/format";

export function Messages() {
  const { id } = useParams();
  const { uid } = useAuth().profile;
  const { conversations, conversationsLoading } = useNotifications();
  const [filter, setFilter] = useState("");
  if (conversationsLoading) return <Spinner />;
  const otherOf = (c) => c.info[c.participants.find((p) => p !== uid)];
  const list = conversations.filter((c) => otherOf(c).name.toLowerCase().includes(filter.toLowerCase()));
  const open = conversations.find((c) => c.id === id);
  return (
    <div className="grid h-[calc(100dvh-7rem)] min-h-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid-cols-[280px_1fr]">
      <nav aria-label="Chats" className={`${id ? "hidden md:block" : ""} overflow-auto border-r border-slate-200`}>
        <div className="p-3"><h1 className="mb-2 text-lg font-black">Messages</h1><input type="search" aria-label="Find a person" placeholder="Find a person" value={filter} onChange={(e) => setFilter(e.target.value)} className="field !mt-0" /></div>
        {list.length === 0 && <p className="p-4 text-sm text-slate-500">{filter ? "Nobody found." : "No chats yet. Open a tutor's page or a booking and press Message."}</p>}
        <ul>{list.map((c) => {
          const unread = c.unread[uid];
          return (
            <li key={c.id}><NavLink to={`/app/messages/${c.id}`} className={({ isActive }) => `flex items-center gap-3 px-3 py-3 ${isActive ? "bg-rose-50" : "hover:bg-slate-50"}`}>
              <Avatar name={otherOf(c).name} src={otherOf(c).photoURL} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{otherOf(c).name}</span><span className={`block truncate text-xs ${unread ? "font-bold" : "text-slate-500"}`}>{c.lastMessage?.text || "New chat"}</span><span className="text-[11px] text-slate-500">{formatDateTime(c.lastMessageAt)}</span></span>
              {unread > 0 && <span className="rounded-full bg-rose-600 px-2 text-xs font-bold text-white" aria-label={`${unread} unread`}>{unread}</span>}
            </NavLink></li>
          );
        })}</ul>
      </nav>
      <div className={`${id ? "" : "hidden md:block"} min-h-0 min-w-0`}>
        {open ? <Thread key={open.id} conversation={open} /> : <div className="p-6">{<Empty title={id ? "Chat not found" : "Choose a chat"} />}</div>}
      </div>
    </div>
  );
}
